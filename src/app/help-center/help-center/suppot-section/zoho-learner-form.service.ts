import { Injectable } from '@angular/core'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'

/**
 * Behaviour for the Learner Portal Zoho web-to-case form
 * (assets/static-data/support-html/zoho_learner_portal_form.html).
 *
 * The form HTML is injected through [innerHTML], so its own <script> never runs.
 * This service re-implements that script and is exposed on `window` (see
 * `exposeHandlers`) for the inline handlers in the markup:
 *   setDependent, zsValidateMandatoryFields, zsOpenFileBrowseAttachment,
 *   zsRenderBrowseFileAttachment, zsRegenerateCaptcha, zsResetWebForm
 */
@Injectable({
  providedIn: 'root',
})
export class ZohoLearnerFormService {
  readonly FORM_ID = '120349000199332086'

  private readonly CATEGORY_ID = 'CASECF5'
  private readonly SUB_CATEGORY_ID = 'CASECF6'
  private readonly PLACEHOLDERS: Record<string, string> = {
    CASECF5: 'Select Category',
    CASECF6: 'Select Sub-Category',
  }
  private readonly MAX_ATTACHMENTS = 5
  private readonly MAX_FILE_SIZE_MB = 20
  private readonly MANDATORY_FIELDS: { name: string, label: string }[] = [
    { name: 'Contact Name', label: 'Name' },
    { name: 'Email', label: 'Email' },
    { name: 'Phone', label: 'Phone' },
    { name: 'Categories', label: 'Categories' },
    { name: 'Sub-Categories', label: 'Sub-Categories' },
    { name: 'Subject', label: 'Subject' },
  ]
  private readonly UNSUPPORTED_EXTENSIONS = [
    'ade', 'adp', 'apk', 'appx', 'appxbundle', 'bat', 'cab', 'cer', 'chm', 'cmd', 'com', 'cpl',
    'dll', 'dmg', 'exe', 'hlp', 'hta', 'ins', 'iso', 'isp', 'jar', 'js', 'jse', 'lnk', 'mde',
    'msc', 'msi', 'msix', 'msixbundle', 'msp', 'mst', 'nsh', 'pif', 'ps1', 'pst', 'reg', 'scr',
    'sct', 'shb', 'sys', 'tmp', 'url', 'vb', 'vbe', 'vbs', 'vxd', 'wsc', 'wsf', 'wsh', 'terminal',
  ]

  private attachedCount = 0
  private freeAttachmentIds: number[] = [1, 2, 3, 4, 5]

  constructor(private configSvc: ConfigurationsService) { }

  /** Call once the form markup is in the DOM. */
  init(): void {
    this.exposeHandlers()
    this.resetAttachmentState()
    const category = this.getSelect(this.CATEGORY_ID)
    if (category) {
      this.setDependent(category)
    }
    this.enableSubmit()
    this.patchUserData()
    this.loadCaptcha()
  }

  private exposeHandlers(): void {
    const w = window as any
    w.setDependent = (sel: HTMLSelectElement) => { this.setDependent(sel); return true }
    w.zsValidateMandatoryFields = () => this.validateMandatoryFields()
    w.zsOpenFileBrowseAttachment = (event: Event) => { this.openFileBrowseAttachment(event); return true }
    w.zsRenderBrowseFileAttachment = (path: string, el: HTMLInputElement) => { this.renderBrowseFileAttachment(path, el); return true }
    w.zsRegenerateCaptcha = () => { this.loadCaptcha(); return true }
    w.zsResetWebForm = () => { this.resetForm(); return true }
  }

  private get form(): HTMLFormElement | null {
    return document.forms.namedItem(`zsWebToCase_${this.FORM_ID}`)
  }

  private getSelect(id: string): HTMLSelectElement | null {
    return document.getElementById(id) as HTMLSelectElement | null
  }

  // ===== Category -> Sub-Category cascade =====
  private getDependencyMap(): any {
    const input = document.getElementById('dependent_field_values_Cases') as HTMLInputElement | null
    if (!input || !input.value) {
      return null
    }
    try {
      return JSON.parse(input.value)
    } catch (e) {
      console.error('Invalid Zoho dependency map', e)
      return null
    }
  }

  setDependent(select: HTMLSelectElement): void {
    try {
      if (select.id === this.CATEGORY_ID) {
        this.populateSubCategories(select.value)
      }
      this.syncSubject()
    } catch (error) {
      console.error('Error updating dependent fields:', error)
    }
  }

  private populateSubCategories(category: string): void {
    const subSelect = this.getSelect(this.SUB_CATEGORY_ID)
    const map = this.getDependencyMap()
    if (!subSelect || !map) {
      return
    }
    const dependents = (map.JSON_VALUES && map.JSON_VALUES[this.CATEGORY_ID]
      && map.JSON_VALUES[this.CATEGORY_ID][this.SUB_CATEGORY_ID]) || {}
    // No category selected => only the placeholder (same as Zoho's "-None-" mapping)
    const values: string[] = category ? (dependents[category] || []) : []
    const previous = subSelect.value

    subSelect.length = 0
    subSelect.add(new Option(this.PLACEHOLDERS[this.SUB_CATEGORY_ID], ''))
    values
      .filter(v => v !== '-None-')
      .forEach(v => subSelect.add(new Option(v, v)))
    subSelect.value = values.includes(previous) ? previous : ''
  }

  /** Subject is read-only and always mirrors the selected sub-category. */
  private syncSubject(): void {
    const subSelect = this.getSelect(this.SUB_CATEGORY_ID)
    const subject = document.getElementsByName('Subject')[0] as HTMLInputElement | undefined
    if (subSelect && subject) {
      subject.value = subSelect.value
    }
  }

  // ===== Validation =====
  validateMandatoryFields(): boolean {
    const form = this.form
    if (!form) {
      return false
    }
    for (const field of this.MANDATORY_FIELDS) {
      const el = form.elements.namedItem(field.name) as HTMLInputElement | HTMLSelectElement | null
      if (!el) {
        continue
      }
      const value = (el.value || '').trim()
      if (!value || value === '-None-') {
        alert(`${field.label} cannot be empty`)
        el.focus()
        return false
      }
      if (field.name === 'Email'
        && !/^([\w_][\w\-_.+'&]*)@(?=.{4,256}$)(\w+(?:[\-_]*\w)*\.)+[a-zA-Z]{2,22}$/.test(value)) {
        alert('Enter a valid email-Id')
        el.focus()
        return false
      }
      if (field.name === 'Phone' && !/^\d{10}$/.test(value)) {
        alert('Enter a valid 10 digit phone number')
        el.focus()
        return false
      }
    }
    const captcha = form.elements.namedItem('zsWebFormCaptchaWord') as HTMLInputElement | null
    if (captcha && !captcha.value.trim()) {
      alert('Please enter the captcha code.')
      captcha.focus()
      return false
    }
    document.getElementById(`zsSubmitButton_${this.FORM_ID}`)?.setAttribute('disabled', 'disabled')
    return true
  }

  private enableSubmit(): void {
    document.getElementById(`zsSubmitButton_${this.FORM_ID}`)?.removeAttribute('disabled')
  }

  // ===== Attachments =====
  openFileBrowseAttachment(event: Event): void {
    if (this.attachedCount >= this.MAX_ATTACHMENTS) {
      event.preventDefault()
    }
  }

  renderBrowseFileAttachment(filePath: string, input: HTMLInputElement): void {
    if (!filePath || !input) {
      return
    }
    const file = input.files && input.files[0]
    if (file && file.size / (1024 * 1024) > this.MAX_FILE_SIZE_MB) {
      input.value = ''
      alert(`Maximum allowed file size is ${this.MAX_FILE_SIZE_MB}MB.`)
      return
    }
    if (this.attachedCount >= this.MAX_ATTACHMENTS) {
      input.value = ''
      this.refreshAttachmentUi()
      return
    }
    const fileName = file ? file.name : (filePath.split('\\').pop() || filePath)
    const ext = (fileName.split('.').pop() || '').toLowerCase()
    if (this.UNSUPPORTED_EXTENSIONS.includes(ext)) {
      input.value = ''
      alert('The file wasn\'t attached since its extension is not supported.')
      return
    }

    const id = parseInt(input.id.split('_')[1], 10)
    this.freeAttachmentIds = this.freeAttachmentIds.filter(x => x !== id)
    this.attachedCount += 1
    this.addFileChip(fileName, id)
    this.refreshAttachmentUi()
  }

  private addFileChip(fileName: string, id: number): void {
    const container = document.getElementById('zsFileBrowseAttachments')
    if (!container) {
      return
    }
    const chip = document.createElement('div')
    chip.className = 'filenamecls zsFontClass'
    chip.id = `file_${id}`
    chip.appendChild(document.createTextNode(fileName))

    const close = document.createElement('a')
    close.className = 'zsfilebrowseAttachment'
    close.id = `fileclose_${id}`
    close.href = 'javascript:;'
    close.style.marginLeft = '10px'
    close.textContent = 'X'
    close.onclick = (e: MouseEvent) => {
      e.preventDefault()
      this.removeAttachment(id)
    }
    chip.appendChild(close)
    container.appendChild(chip)
  }

  private removeAttachment(id: number): void {
    const input = document.getElementById(`zsattachment_${id}`) as HTMLInputElement | null
    if (input) {
      input.value = ''
    }
    document.getElementById(`file_${id}`)?.remove()
    this.attachedCount = Math.max(0, this.attachedCount - 1)
    if (!this.freeAttachmentIds.includes(id)) {
      this.freeAttachmentIds.push(id)
    }
    this.refreshAttachmentUi()
  }

  /** Only the next free file input sits on top of the drop zone; all hidden when full. */
  private refreshAttachmentUi(): void {
    const full = this.attachedCount >= this.MAX_ATTACHMENTS
    const nextId = this.freeAttachmentIds[0]
    for (let i = 1; i <= this.MAX_ATTACHMENTS; i += 1) {
      const input = document.getElementById(`zsattachment_${i}`) as HTMLElement | null
      if (input) {
        input.style.display = !full && i === nextId ? 'block' : 'none'
      }
    }
    const limitMsg = document.getElementById('zsMaxLimitMessage')
    if (limitMsg) {
      limitMsg.style.display = full ? 'block' : 'none'
    }
    const browse = document.getElementById('zsBrowseAttachment')
    if (browse) {
      browse.style.cursor = full ? 'default' : 'pointer'
    }
  }

  private resetAttachmentState(): void {
    this.attachedCount = 0
    this.freeAttachmentIds = [1, 2, 3, 4, 5]
    for (let i = 1; i <= this.MAX_ATTACHMENTS; i += 1) {
      const input = document.getElementById(`zsattachment_${i}`) as HTMLInputElement | null
      if (input) {
        input.value = ''
      }
    }
    const container = document.getElementById('zsFileBrowseAttachments')
    if (container) {
      container.innerHTML = ''
    }
    this.refreshAttachmentUi()
  }

  // ===== Captcha =====
  loadCaptcha(): void {
    try {
      const xhr = new XMLHttpRequest()
      xhr.open('GET', `https://desk.zoho.in/support/GenerateCaptcha?action=getNewCaptcha&_=${new Date().getTime()}`, true)
      xhr.onreadystatechange = () => {
        if (xhr.readyState === 4 && xhr.status === 200) {
          try {
            const response = JSON.parse(xhr.responseText)
            const img = document.getElementById('zsCaptchaUrl') as HTMLImageElement | null
            if (img) {
              img.src = response.captchaUrl
            }
            const digest = document.getElementsByName('xJdfEaS')[0] as HTMLInputElement | undefined
            if (digest) {
              digest.value = response.captchaDigest
            }
            const loading = document.getElementById('zsCaptchaLoading')
            if (loading) {
              loading.style.display = 'none'
            }
            const captcha = document.getElementById('zsCaptcha')
            if (captcha) {
              captcha.style.display = 'block'
            }
          } catch (e) {
            console.error('Error parsing captcha response:', e)
          }
        }
      }
      xhr.send()
    } catch (error) {
      console.error('Error loading Zoho captcha:', error)
    }
  }

  // ===== Reset =====
  resetForm(): void {
    try {
      const form = this.form
      if (form) {
        form.reset()
      }
      const category = this.getSelect(this.CATEGORY_ID)
      if (category) {
        this.setDependent(category)
      }
      this.enableSubmit()
      this.resetAttachmentState()
      // form.reset() clears the read-only prefilled user details, so restore them
      this.patchUserData()
    } catch (error) {
      console.error('Error resetting Zoho form:', error)
    }
  }

  // ===== Prefill logged-in user details =====
  patchUserData(): void {
    const user = this.configSvc.unMappedUser
    const personal = (user && user.profileDetails && user.profileDetails.personalDetails) || {}
    const phoneDigits = String(personal.mobile || '').replace(/\D/g, '')
    const values: Record<string, string> = {
      'Contact Name': personal.firstname || '',
      Email: personal.primaryEmail || '',
      // Only lock the phone when it is a valid 10-digit number, otherwise let the user fix it
      Phone: phoneDigits.length >= 10 ? phoneDigits.slice(-10) : '',
    }
    Object.keys(values).forEach(name => {
      const input = document.querySelector(`#zohoSupportWebToCase input[name="${name}"]`) as HTMLInputElement | null
      if (input && values[name]) {
        input.value = values[name]
        input.readOnly = true
      }
    })
  }
}
