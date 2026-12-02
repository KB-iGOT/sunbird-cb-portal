import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { timeout } from 'rxjs/operators'

@Injectable({
  providedIn: 'root',
})

export class AdivaniTranslationService {
  currentLanguage: string = 'en';
  adivaniCurrentLanguage: string = 'eng'
  baseURl: string = ''
  id: string | null = null;
  translationApiUrl =
    'https://adivaani.tribal.gov.in/api/translation/translate';

  sourceLanguage = 'eng';

  translationLanguages = [
    { name: 'English', code: 'eng' },
    { name: 'Hindi', code: 'hin' },
    { name: 'Santali', code: 'sat' },
    { name: 'Gondi', code: 'gnd' },
    { name: 'Mundari', code: 'mun' },
    { name: 'Bhili', code: 'bhili' },
    { name: 'Bettakuruba', code: 'bettakuruba' },
    { name: 'Garo', code: 'garo' },
    { name: 'Kokborok', code: 'kokborok' },
    { name: 'Koya', code: 'koya' },
    { name: 'Kui', code: 'kui' }
  ];

  isTranslating = false;

  //Elements that should not be translated
  private readonly EXCLUDED_TAGS: string[] = [
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'CODE',
    'PRE',
    'TEXTAREA',
    'INPUT',
    'SELECT',
    'OPTION',
    'SVG',
    'CANVAS',
    'A',
    'MAT-ICON'
  ];

  private translationCache = new Map<string, string>();
  private originalTextMap = new Map<Text, string>();
  private translationVersion = 0;

  private readonly excludedTags = [
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE',
    'TEXTAREA', 'INPUT', 'SELECT', 'OPTION',
    'SVG', 'CANVAS'
  ];

  private readonly concurrentRequests = 3;
  constructor(
    private http: HttpClient,
  ) { }

  private extractTextNodes(root: HTMLElement): {
    node: Text
    originalText: string
  }[] {

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node: Node) => {

          const text = node.nodeValue?.trim()

          if (!text) {
            return NodeFilter.FILTER_REJECT
          }

          const parent = node.parentElement

          if (!parent) {
            return NodeFilter.FILTER_REJECT
          }

          if (this.excludedTags.includes(parent.tagName)) {
            return NodeFilter.FILTER_REJECT
          }

          if (
            parent.closest(
              '[data-no-translate], [contenteditable="true"], [nodtranslate], [custom-lang], [role="article"]'
            )
            || this.EXCLUDED_TAGS.includes(parent.tagName)
          ) {
            return NodeFilter.FILTER_REJECT
          }

          const style = window.getComputedStyle(parent)

          if (
            style.display === 'none' ||
            style.visibility === 'hidden' ||
            parent.getClientRects().length === 0
          ) {
            return NodeFilter.FILTER_REJECT
          }

          return NodeFilter.FILTER_ACCEPT
        }
      }
    )

    const nodes: {
      node: Text
      originalText: string
    }[] = []

    while (walker.nextNode()) {

      const node = walker.currentNode as Text

      if (!this.originalTextMap.has(node)) {
        this.originalTextMap.set(node, node.nodeValue || '')
      }

      nodes.push({
        node,
        originalText: this.originalTextMap.get(node)!
      })
    }

    return nodes
  }

  private async translateText(
    text: string,
    targetLanguage: string
  ): Promise<string> {

    const cacheKey = `${this.sourceLanguage}_${targetLanguage}_${text}`

    if (this.translationCache.has(cacheKey)) {
      return this.translationCache.get(cacheKey)!
    }

    const payload = {
      text,
      source_language: this.sourceLanguage,
      target_language: targetLanguage
    }

    const response = await this.http
      .post<any>(this.translationApiUrl, payload)
      .pipe(timeout(70000))
      .toPromise()

    const translatedText = response?.translated_text

    if (!translatedText) {
      throw new Error('Empty translation response')
    }

    this.translationCache.set(cacheKey, translatedText)

    return translatedText
  }


  public async translatePage(
    targetLanguage: string,
    version: number,
    originalTextMap: any
  ): Promise<void> {

    // Synchronize version before waiting
    this.translationVersion = version

    try {

      console.log('[Adivaani] Waiting for page content...')

      // Wait until DOM changes stop
      await this.waitForDOMStability(2000, 15000)

      // Stop if another language was selected
      if (version !== this.translationVersion) {
        return
      }

      this.originalTextMap = originalTextMap

      // Extract text only after page content is ready
      const textNodes = this.extractTextNodes(document.body)

      console.log('[Adivaani] Page content ready')
      console.log('[Adivaani] Total text nodes:', textNodes.length)

      let completed = 0
      let failed = 0
      let index = 0

      const worker = async (): Promise<void> => {

        while (
          index < textNodes.length &&
          version === this.translationVersion
        ) {

          const currentIndex = index++
          const item = textNodes[currentIndex]

          if (!item.node.isConnected) {
            continue
          }

          try {

            const translated = await this.translateText(
              item.originalText.trim(),
              targetLanguage
            )

            if (
              item.node.isConnected &&
              version === this.translationVersion
            ) {

              const leadingWhitespace =
                item.originalText.match(/^\s*/)?.[0] || ''

              const trailingWhitespace =
                item.originalText.match(/\s*$/)?.[0] || ''

              item.node.nodeValue =
                leadingWhitespace +
                translated +
                trailingWhitespace
            }

            completed++

          } catch (error) {

            failed++

            console.error(
              '[Adivaani] Translation failed:',
              item.originalText,
              error
            )
          }

          console.log(
            `[Adivaani] Progress: ${completed + failed}/${textNodes.length}`
          )
        }
      }

      await Promise.all(
        Array.from(
          { length: this.concurrentRequests },
          () => worker()
        )
      )

    } finally {

      if (version === this.translationVersion) {
        this.isTranslating = false
      }

      console.log('[Adivaani] Translation completed')
    }
  }


  private waitForDOMStability(
    quietTime = 2000,
    maxWait = 15000
  ): Promise<void> {

    return new Promise(resolve => {

      let debounceTimer: any
      let maxWaitTimer: any
      let resolved = false

      const observer = new MutationObserver(() => {
        clearTimeout(debounceTimer)
        debounceTimer = setTimeout(finish, quietTime)
      })

      const finish = () => {

        if (resolved) {
          return
        }

        resolved = true

        observer.disconnect()
        clearTimeout(debounceTimer)
        clearTimeout(maxWaitTimer)

        resolve()
      }

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      })

      // Wait until DOM has remained unchanged for 2 seconds
      debounceTimer = setTimeout(finish, quietTime)

      // Never wait indefinitely
      maxWaitTimer = setTimeout(finish, maxWait)

    })
  }
}
