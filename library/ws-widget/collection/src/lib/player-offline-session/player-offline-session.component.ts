import {
  Component,
  Input,
  OnDestroy,
  OnInit,
  Optional,
  inject,
} from '@angular/core'
import { Platform } from '@angular/cdk/platform'
import { ActivatedRoute, Router } from '@angular/router'
import { DomSanitizer } from '@angular/platform-browser'
import { TranslateService } from '@ngx-translate/core'
import { NsWidgetResolver, WidgetBaseComponent } from '@sunbird-cb/resolver'
import {
  fileExtensionOf,
  findLearnerSessionResource,
  formatSessionClock,
  hostOf,
  LEGACY_SESSION_CONTENT_TITLE,
  LearnerSessionResource,
  learnerSessionResources,
  WidgetContentService,
  youtubeEmbedUrl,
} from '@sunbird-cb/toc'
import { Subscription } from 'rxjs'
import { ServerClockService } from '@sunbird-cb/utils-v2'
import { LiContext, LiLearnerSession, LiProgramInfo, LiSessionDay } from '@sunbird-cb/live-interaction'
import { environment } from 'src/environments/environment'
import { IOfflineSessionStage, IWidgetsPlayerOfflineSessionData } from './player-offline-session.model'

/** English defaults for the `playerofflinesession.*` keys */
const STAGE_LABELS: { [key: string]: string } = {
  selectResource: 'Select a resource to view',
  selectResourceHint: 'Pick any item on the right — video, audio, PDF, HTML, a link or a live interaction — and it plays here.',
  liveInteractionPlaceholder: 'Live interaction will open here',
  cantPlay: 'This resource can’t be played here',
  openInNewTab: 'Open in new tab',
  openLink: 'Open link',
  download: 'Download',
  sessionUnavailable: 'This session isn’t available',
  file: 'File',
  today: 'Today',
}

const EMPTY_STAGE: IOfflineSessionStage = { view: 'empty', resource: null }

/**
 * The offline session player (learner spec §3.2): a stage that plays the resource chosen by
 * `?resource=<key>`, with the session details under it. Every player runs with telemetry off and
 * without an identifier / collectionId, so nothing is written to the course progress.
 */
@Component({
  selector: 'ws-widget-player-offline-session',
  templateUrl: './player-offline-session.component.html',
  styleUrls: ['./player-offline-session.component.scss'],
  standalone: false,
})
export class PlayerOfflineSessionComponent extends WidgetBaseComponent
  implements OnInit, OnDestroy, NsWidgetResolver.IWidgetData<any> {
  @Input() widgetData!: IWidgetsPlayerOfflineSessionData
  tocConfig = null
  /** `?resource=` of the current URL */
  selectedKey: string | null = null
  /** the old TOC's `sessionContentData` push: an HTML link to show */
  legacyHtmlUrl: string | null = null
  /** a Live Interaction plays on the stage only when the app provides the learner session (learner-li.providers) */
  readonly liveInteractionOn: boolean
  /** `?collectionId=` and `?batchId=`: the Live Interaction's program and batch */
  private programId = ''
  private batchId = ''
  /** `?collectionType=` and `?courseName=`: the program card on the Live Interaction's waiting screen */
  private programCategory = ''
  private programName = ''
  private programMemo: { sessionData: any, category: string, name: string, info: LiProgramInfo | null } | null = null
  private subscriptions: Subscription[] = []
  /** the server's clock (the API `ts`), never the device's: it decides the offline session's day */
  private readonly clock = inject(ServerClockService, { optional: true })
  private stageMemo: {
    content: any, sessionData: any, key: string | null, legacy: string | null, stage: IOfflineSessionStage
  } | null = null

  constructor(
    private widgetContentSvc: WidgetContentService,
    private sanitizer: DomSanitizer,
    private activatedRoute: ActivatedRoute,
    private platform: Platform,
    @Optional() private translate?: TranslateService,
    @Optional() liSession?: LiLearnerSession | null,
    @Optional() private router?: Router | null,
  ) {
    super()
    this.liveInteractionOn = !!liSession
  }

  ngOnInit() {
    this.subscriptions.push(this.widgetContentSvc.tocConfigData.subscribe((data: any) => {
      this.tocConfig = data
    }))
    // compatibility: an older TOC pushes the legacy HTML link here instead of setting ?resource=
    this.subscriptions.push(this.widgetContentSvc.sessionContentData.subscribe((data: any) => {
      const link = data && typeof data.sessionContentDetail === 'string' ? data.sessionContentDetail.trim() : ''
      this.legacyHtmlUrl = link || null
    }))
    this.subscriptions.push(this.activatedRoute.queryParamMap.subscribe(params => {
      const key = params.get('resource')
      this.selectedKey = key ? key : null
      const programId = params.get('collectionId') || ''
      const batchId = params.get('batchId') || ''
      this.programCategory = params.get('collectionType') || ''
      this.programName = params.get('courseName') || ''
      if (programId !== this.programId || batchId !== this.batchId) {
        this.programId = programId
        this.batchId = batchId
        // the Live Interaction context is part of the stage
        this.stageMemo = null
      }
    }))
  }

  ngOnDestroy() {
    this.subscriptions.forEach(subscription => subscription.unsubscribe())
    this.subscriptions = []
  }

  get content(): any {
    return this.widgetData && this.widgetData.content
  }

  /** the batch session (`sessionDetails_v2` item), set by the route once the batch is read */
  get sessionData(): any {
    return this.content && this.content.sessionData
  }

  /**
   * The offline session's day against today on the server's clock: 'today' offers Join, 'upcoming'
   * shows Join greyed out, 'past' shows Session over. Null (no start date, or no server clock) leaves
   * Join as it was.
   */
  get liDay(): LiSessionDay | null {
    const s = this.sessionData
    const start = s && typeof s.startDate === 'string' ? s.startDate.trim().slice(0, 10) : ''
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !this.clock) {
      return null
    }
    const now = new Date(this.clock.now())
    if (isNaN(now.getTime())) {
      return null
    }
    const pad = (n: number) => (n < 10 ? '0' : '') + n
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    if (start === today) {
      return 'today'
    }
    return start < today ? 'past' : 'upcoming'
  }

  get sessionUnavailable(): boolean {
    return !!(this.widgetData && this.widgetData.sessionUnavailable)
  }

  /** the merged learner list, the same one the TOC rows show */
  get resources(): LearnerSessionResource[] {
    return learnerSessionResources(this.sessionData, this.content)
  }

  /**
   * What the stage shows. Kept as the same object while its inputs are unchanged, so the player is
   * created once per selection; a new selection gives a new player config and the old player is
   * destroyed (see the `*ngFor` over `[stage.player]` in the template).
   */
  get stage(): IOfflineSessionStage {
    const content = this.content
    const sessionData = this.sessionData
    const key = this.selectedKey
    const legacy = this.legacyHtmlUrl
    const memo = this.stageMemo
    if (memo && memo.content === content && memo.sessionData === sessionData && memo.key === key && memo.legacy === legacy) {
      return memo.stage
    }
    const stage = this.buildStage(content, sessionData, key, legacy)
    this.stageMemo = { content, sessionData, key, legacy, stage }
    return stage
  }

  /** "Offline · Dec 4, 2026 · 10:00 AM – 12:00 PM" pieces after the type */
  get sessionTimeRange(): string {
    const s = this.sessionData
    if (!s) {
      return ''
    }
    const start = formatSessionClock(s.startTime)
    const end = formatSessionClock(s.endTime)
    return start && end ? `${start} – ${end}` : (start || end)
  }

  /** `playerofflinesession.<key>`, falling back to English when there is no translation */
  /** the one-item lists that swap the player, media or frame per selection are told apart by the item itself */
  trackBySelf(_index: number, item: any): any {
    return item
  }

  label(key: string): string {
    const fullKey = `playerofflinesession.${key}`
    const english = STAGE_LABELS[key] || key
    if (!this.translate) {
      return english
    }
    const value = this.translate.instant(fullKey)
    return typeof value === 'string' && value && value !== fullKey ? value : english
  }

  private buildStage(content: any, sessionData: any, key: string | null, legacy: string | null): IOfflineSessionStage {
    if (legacy) {
      const resource: LearnerSessionResource = {
        key: 'legacy-session-content', kind: 'html', title: LEGACY_SESSION_CONTENT_TITLE, url: legacy, source: 'legacy',
      }
      return this.stageFor(resource)
    }
    const resource = findLearnerSessionResource(learnerSessionResources(sessionData, content), key)
    return resource ? this.stageFor(resource) : EMPTY_STAGE
  }

  private stageFor(resource: LearnerSessionResource): IOfflineSessionStage {
    const url = resource.url
    switch (resource.kind) {
      // plain <video> / <audio>: the course players carry progress, up-next and auto-next logic a session doesn't need
      case 'video':
        return url ? { resource, view: 'video', mediaUrl: contentStoreUrl(url) } : this.unknownStage(resource)
      case 'audio':
        return url ? { resource, view: 'audio', mediaUrl: contentStoreUrl(url) } : this.unknownStage(resource)
      case 'pdf':
        return url ? { resource, view: 'player', player: this.pdfPlayer(url) } : this.unknownStage(resource)
      case 'youtube': {
        const embed = youtubeEmbedUrl(url)
        return embed ? { resource, view: 'player', player: this.youtubePlayer(embed) } : this.unknownStage(resource)
      }
      case 'html':
        return isHttpUrl(url)
          ? { resource, view: 'html', frameUrl: this.sanitizer.bypassSecurityTrustResourceUrl(url) }
          : this.unknownStage(resource)
      case 'link':
        return isHttpUrl(url) ? { resource, view: 'link', host: hostOf(url) } : this.unknownStage(resource)
      case 'document': {
        if (!url) {
          return this.unknownStage(resource)
        }
        // an attachment that is really an mp4 / mp3 plays (older @sunbird-cb/toc calls it a document)
        const media = mediaViewOf(url)
        if (media) {
          return { resource, view: media, mediaUrl: contentStoreUrl(url) }
        }
        return { resource, view: 'document', fileType: (fileExtensionOf(url) || '').toUpperCase() || this.label('file') }
      }
      case 'liveInteraction':
        return { resource, view: 'liveInteraction', liContext: this.liContextFor(resource) }
      default:
        return this.unknownStage(resource)
    }
  }

  /** where the PiP's Expand comes back to: this player, at the selected resource */
  get liReturnTo(): string | null {
    return this.router ? this.router.url : null
  }

  /**
   * The Live Interaction's program card (learner Figma 02): the program's category and name from the URL, and the
   * session's first facilitator. The same object while those are unchanged; null without a program name.
   */
  get liProgram(): LiProgramInfo | null {
    const sessionData = this.sessionData
    const category = this.programCategory
    const name = this.programName
    const memo = this.programMemo
    if (memo && memo.sessionData === sessionData && memo.category === category && memo.name === name) {
      return memo.info
    }
    const facilitators = sessionData && Array.isArray(sessionData.facilatorDetails) ? sessionData.facilatorDetails : []
    const first = facilitators.find((item: any) => item && typeof item.name === 'string' && item.name.trim())
    const info: LiProgramInfo | null = name
      ? { category, title: name, facilitator: first ? first.name.trim() : '' }
      : null
    this.programMemo = { sessionData, category, name, info }
    return info
  }

  /** Live Interaction "Session complete" → the program's page */
  liBackToProgram(): void {
    if (this.router && this.programId) {
      this.router.navigate(['/app/toc', this.programId, 'overview'], this.batchId ? { queryParams: { batchId: this.batchId } } : {})
    }
  }

  /** Live Interaction "Connection lost" → home */
  liBackToHome(): void {
    if (this.router) {
      this.router.navigateByUrl('/page/home')
    }
  }

  /** which Live Interaction of which batch session: null without the program, batch, session or group */
  private liContextFor(resource: LearnerSessionResource): LiContext | null {
    const sessionId = this.content && this.content.identifier
    if (!this.programId || !this.batchId || !sessionId || !resource.groupId) {
      return null
    }
    return { programId: this.programId, batchId: this.batchId, sessionId, groupId: resource.groupId }
  }

  private unknownStage(resource: LearnerSessionResource): IOfflineSessionStage {
    return { resource, view: 'unknown' }
  }

  // ---- pdf / youtube players: telemetry off, no identifier / collectionId, so no progress is written ----

  private pdfPlayer(url: string) {
    return {
      widgetType: 'player',
      widgetSubType: 'playerPDF',
      widgetData: {
        pdfUrl: contentStoreUrl(url),
        disableTelemetry: true,
        hideControls: true,
        fitToWidth: true,
        mimeType: 'application/pdf',
      },
    }
  }

  private youtubePlayer(embedUrl: string) {
    return {
      widgetType: 'player',
      widgetSubType: 'playerYoutube',
      widgetData: {
        url: embedUrl,
        // as the YouTube route
        isVideojs: !this.platform.ANDROID,
        disableTelemetry: true,
        mimeType: 'video/x-youtube',
      },
    }
  }

}

const VIDEO_EXTENSIONS = ['mp4', 'm4v', 'webm', 'mov', 'ogv']
const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'aac', 'wav', 'oga', 'ogg']

/** 'video' / 'audio' when the file extension is one the browser plays natively, else null */
function mediaViewOf(url: string): 'video' | 'audio' | null {
  const ext = fileExtensionOf(url)
  if (VIDEO_EXTENSIONS.includes(ext)) {
    return 'video'
  }
  return AUDIO_EXTENSIONS.includes(ext) ? 'audio' : null
}

function isHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url || '')
}

/** a content-store link rewritten to the configured host and bucket, as the viewer routes' generateUrl does */
export function contentStoreUrl(url: string): string {
  if (!url || !url.includes('/content-store/') || !environment.azureHost || !environment.azureBucket) {
    return url
  }
  const chunk = url.split('/')
  const host = environment.azureHost.split('/')
  if (chunk.length < 4 || host.length < 3) {
    return url
  }
  return chunk
    .map((part, i) => (i === 2 ? host[2] : i === 3 ? environment.azureBucket : part))
    .join('/')
}
