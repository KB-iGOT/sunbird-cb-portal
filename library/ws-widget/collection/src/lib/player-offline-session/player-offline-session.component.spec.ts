import { NO_ERRORS_SCHEMA } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { Platform } from '@angular/cdk/platform'
import { ActivatedRoute, convertToParamMap, ParamMap, Router } from '@angular/router'
import { learnerSessionResources, WidgetContentService } from '@sunbird-cb/toc'
import { LiLearnerSession } from '@sunbird-cb/live-interaction'
import { ServerClockService } from '@sunbird-cb/utils-v2'
import { By } from '@angular/platform-browser'
import { BehaviorSubject } from 'rxjs'

import { PlayerOfflineSessionComponent } from './player-offline-session.component'

const CS = 'https://portal.qa.karmayogibharat.net/content-store/content/do_1/artifact'

const SESSION = {
  sessionId: 'do_session_1',
  title: 'Session 1 Training',
  description: 'What we cover',
  sessionType: 'Offline',
  startDate: '2026-12-04',
  startTime: '10:00',
  endTime: '12:00',
  resources: [
    { resourceType: 'Resource Video(MP4)', resourceTitle: 'Talk', resourceLink: `${CS}/talk.mp4` },
    { resourceType: 'Resource Audio(MP3)', resourceTitle: 'Podcast', resourceLink: `${CS}/pod.mp3` },
    { resourceType: 'Attachment(PDF,DOC)', resourceTitle: 'Slides', resourceLink: `${CS}/slides.pdf` },
    { resourceType: 'URL', resourceTitle: 'Clip', resourceLink: 'https://www.youtube.com/watch?v=abcdefghijk' },
    { resourceType: 'Resource HTML', resourceTitle: 'Page', resourceLink: `${CS}/index.html` },
    { resourceType: 'URL', resourceTitle: 'Example', resourceLink: 'https://example.org/read' },
    { resourceType: 'Attachment(PDF,DOC)', resourceTitle: 'Worksheet', resourceLink: `${CS}/sheet.docx` },
    { resourceType: 'Live Interaction', resourceTitle: 'Quick poll', resourceLink: '', groupId: 'grp_1' },
    { resourceType: 'Live Interaction', resourceTitle: 'Broken poll', resourceLink: '' },
    { resourceType: 'Something New', resourceTitle: 'Mystery', resourceLink: 'https://example.org/m' },
  ],
}
const CONTENT = { identifier: 'do_session_1', name: 'Session 1 Training', sessionData: SESSION }
const KEYS = learnerSessionResources(SESSION, CONTENT).map(r => r.key)

describe('PlayerOfflineSessionComponent', () => {
  let component: PlayerOfflineSessionComponent
  let fixture: ComponentFixture<PlayerOfflineSessionComponent>
  let queryParamMap: BehaviorSubject<ParamMap>
  let sessionContentData: BehaviorSubject<any>

  beforeEach(waitForAsync(() => {
    queryParamMap = new BehaviorSubject<ParamMap>(convertToParamMap({}))
    sessionContentData = new BehaviorSubject<any>({})
    TestBed.configureTestingModule({
      declarations: [PlayerOfflineSessionComponent],
      providers: [
        { provide: WidgetContentService, useValue: { sessionContentData, tocConfigData: new BehaviorSubject<any>({}) } },
        { provide: ActivatedRoute, useValue: { queryParamMap } },
        { provide: Platform, useValue: { ANDROID: false, IOS: false, WEBKIT: false, SAFARI: false } },
        { provide: ServerClockService, useValue: { now: () => new Date(2026, 11, 4, 9).getTime() } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
    .compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(PlayerOfflineSessionComponent)
    component = fixture.componentInstance
    component.widgetData = { identifier: 'do_session_1', content: CONTENT }
  })

  function select(index: number | null) {
    queryParamMap.next(convertToParamMap(index === null ? {} : { resource: KEYS[index] }))
    fixture.detectChanges()
  }

  function text(selector: string): string {
    const el = fixture.nativeElement.querySelector(selector)
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''
  }

  function playerHost(): HTMLElement | null {
    return fixture.nativeElement.querySelector('.stage__player-host')
  }

  it('should create', () => {
    fixture.detectChanges()
    expect(component).toBeTruthy()
  })

  describe('empty state', () => {
    it('shows "Select a resource to view" when nothing is selected', () => {
      select(null)
      expect(component.stage.view).toBe('empty')
      expect(text('.stage__heading')).toBe('Select a resource to view')
      expect(text('.stage__body')).toContain('Pick any item on the right')
    })

    it('shows the empty state for an unknown key', () => {
      queryParamMap.next(convertToParamMap({ resource: 'no-such-key' }))
      fixture.detectChanges()
      expect(component.stage.view).toBe('empty')
      expect(text('.stage__heading')).toBe('Select a resource to view')
    })

    it('drops the "pick an item" line when the session has no resources', () => {
      component.widgetData = { identifier: 'x', content: { identifier: 'x', name: 'Empty', sessionData: { sessionId: 'x' } } }
      select(null)
      expect(fixture.nativeElement.querySelector('.stage__body')).toBeNull()
    })

    it('shows the session details and the attendance card when the session has no resources', () => {
      component.widgetData = { identifier: 'x', content: { identifier: 'x', name: 'Empty', sessionData: { sessionId: 'x' } } }
      select(null)
      expect(component.stage.view).toBe('empty')
      expect(text('.session-details__title')).toBe('Empty')
      expect(fixture.nativeElement.querySelector('ws-widget-attendance-card')).toBeTruthy()
    })
  })

  describe('native media', () => {
    it('video → a <video> with controls, no autoplay, no course player', () => {
      select(0)
      expect(component.stage.view).toBe('video')
      expect(component.stage.player).toBeUndefined()
      const video: HTMLVideoElement = fixture.nativeElement.querySelector('.stage__video video')
      expect(video).toBeTruthy()
      expect(video.getAttribute('src')).toContain('talk.mp4')
      expect(video.hasAttribute('controls')).toBe(true)
      expect(video.hasAttribute('autoplay')).toBe(false)
      expect(playerHost()).toBeNull()
    })

    it('audio → an <audio> with the title and controls, no autoplay', () => {
      select(1)
      expect(component.stage.view).toBe('audio')
      expect(text('.stage__card--audio .stage__heading')).toBe('Podcast')
      const audio: HTMLAudioElement = fixture.nativeElement.querySelector('.stage__card--audio audio')
      expect(audio.getAttribute('src')).toContain('pod.mp3')
      expect(audio.hasAttribute('controls')).toBe(true)
      expect(audio.hasAttribute('autoplay')).toBe(false)
    })

    it.each([[0, 'video'], [1, 'audio']])('resource %i → the %s offers no download, in its menu or on right-click', (index, tag) => {
      select(index)
      const media: HTMLMediaElement = fixture.nativeElement.querySelector(tag)
      expect(media.getAttribute('controlsList')).toBe('nodownload')
      const rightClick = new MouseEvent('contextmenu', { cancelable: true })
      media.dispatchEvent(rightClick)
      expect(rightClick.defaultPrevented).toBe(true)
    })

    it('a "document" whose file is an mp4 / mp3 still plays (older toc classification)', () => {
      const legacy = { sessionId: 's', sessionHandouts: [] as any[] }
      const content = { identifier: 's', name: 'S', sessionData: legacy }
      component.widgetData = { identifier: 's', content }
      const stageFor = (url: string) => (component as any).stageFor({ key: 'k', kind: 'document', title: 'T', url, source: 'legacy' })
      expect(stageFor(`${CS}/talk.mp4`).view).toBe('video')
      expect(stageFor(`${CS}/pod.MP3?x=1`).view).toBe('audio')
      expect(stageFor(`${CS}/sheet.docx`).view).toBe('document')
    })

    it('switching from video to audio removes the <video>, which stops it', () => {
      select(0)
      const video: HTMLVideoElement = fixture.nativeElement.querySelector('video')
      select(1)
      expect(video.isConnected).toBe(false)
      expect(fixture.nativeElement.querySelector('video')).toBeNull()
      expect(fixture.nativeElement.querySelector('audio')).toBeTruthy()
    })
  })

  describe('players: telemetry off, no identifier / collectionId', () => {
    function expectNoProgress(player: any) {
      expect(player.widgetData.disableTelemetry).toBe(true)
      expect(player.widgetData.identifier).toBeUndefined()
      expect(player.widgetData.collectionId).toBeUndefined()
    }

    it('pdf → playerPDF', () => {
      select(2)
      const player = component.stage.player
      expect(player.widgetSubType).toBe('playerPDF')
      expect(player.widgetData.pdfUrl).toContain('slides.pdf')
      expect(player.widgetData.fitToWidth).toBe(true)
      expect(player.widgetData.readValuesQueryParamsKey).toBeUndefined()
      expectNoProgress(player)
    })

    it('youtube → playerYoutube with the embed URL', () => {
      select(3)
      const player = component.stage.player
      expect(player.widgetSubType).toBe('playerYoutube')
      expect(player.widgetData.url).toBe('https://www.youtube.com/embed/abcdefghijk')
      expectNoProgress(player)
    })
  })

  it('html → a sandboxed iframe', () => {
    select(4)
    const iframe: HTMLIFrameElement = fixture.nativeElement.querySelector('.stage__frame iframe')
    expect(iframe).toBeTruthy()
    expect(iframe.getAttribute('sandbox')).toContain('allow-scripts')
    // scripts run, but not as the portal: no same-origin access to its cookies, storage or page
    expect(iframe.getAttribute('sandbox')).not.toContain('allow-same-origin')
    expect(iframe.src).toContain('index.html')
  })

  it('link → a card with the host and Open link in a new tab, no iframe', () => {
    select(5)
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull()
    expect(text('.stage__card .stage__heading')).toBe('Example')
    expect(text('.stage__card .stage__body')).toBe('example.org')
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.stage__action')
    expect(link.textContent).toContain('Open link')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('href')).toBe('https://example.org/read')
  })

  it('document → a card with the type and Download', () => {
    select(6)
    expect(text('.stage__card .stage__heading')).toBe('Worksheet')
    expect(text('.stage__card .stage__body')).toBe('DOCX')
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.stage__action')
    expect(link.textContent).toContain('Download')
    expect(link.hasAttribute('download')).toBe(true)
  })

  it('liveInteraction → the placeholder with the title', () => {
    select(7)
    expect(component.stage.view).toBe('liveInteraction')
    expect(text('.stage__heading')).toBe('Live interaction will open here')
    expect(text('.stage__body')).toBe('Quick poll')
  })

  describe('Live Interaction with the learner session provided', () => {
    /** the server's clock; the device's is set far off to show it is never read */
    let serverNow: number
    beforeEach(() => {
      serverNow = new Date(2026, 11, 4, 9, 30).getTime()
      jest.spyOn(Date, 'now').mockReturnValue(new Date(2030, 0, 1).getTime())
      TestBed.resetTestingModule()
      TestBed.configureTestingModule({
        declarations: [PlayerOfflineSessionComponent],
        providers: [
          { provide: WidgetContentService, useValue: { sessionContentData, tocConfigData: new BehaviorSubject<any>({}) } },
          { provide: ActivatedRoute, useValue: { queryParamMap } },
          { provide: Platform, useValue: { ANDROID: false, IOS: false, WEBKIT: false, SAFARI: false } },
          { provide: LiLearnerSession, useValue: {} },
          { provide: ServerClockService, useValue: { now: () => serverNow } },
          {
            provide: Router,
            useValue: { url: '/viewer/offline-session/do_session_1?resource=grp_1', navigate: jest.fn(), navigateByUrl: jest.fn() },
          },
        ],
        schemas: [NO_ERRORS_SCHEMA],
      })
      fixture = TestBed.createComponent(PlayerOfflineSessionComponent)
      component = fixture.componentInstance
      component.widgetData = { identifier: 'do_session_1', content: CONTENT }
    })

    function selectWithBatch(index: number, params: any = { collectionId: 'do_prog', batchId: 'b1' }) {
      queryParamMap.next(convertToParamMap({ ...params, resource: KEYS[index] }))
      fixture.detectChanges()
    }

    it('plays it on the stage with its program, batch, session and group', () => {
      selectWithBatch(7)
      const stage = fixture.debugElement.query(By.css('sb-uic-li-participant'))
      expect(stage).toBeTruthy()
      expect(stage.properties['context']).toEqual({ programId: 'do_prog', batchId: 'b1', sessionId: 'do_session_1', groupId: 'grp_1' })
      expect(stage.properties['title']).toBe('Quick poll')
      expect(stage.properties['returnTo']).toBe('/viewer/offline-session/do_session_1?resource=grp_1')
      expect(text('.stage__heading')).toBe('')
    })

    it('gives the stage the program card: category and name from the URL, the session\'s first facilitator', () => {
      component.widgetData = {
        identifier: 'do_session_1',
        content: { ...CONTENT, sessionData: { ...CONTENT.sessionData, facilatorDetails: [{ name: '' }, { name: ' Dr. Anjali Mehta ' }] } },
      }
      selectWithBatch(7, { collectionId: 'do_prog', batchId: 'b1', collectionType: 'Blended Program', courseName: 'Holistic Living' })
      const stage = fixture.debugElement.query(By.css('sb-uic-li-participant'))
      expect(stage.properties['program']).toEqual({ category: 'Blended Program', title: 'Holistic Living', facilitator: 'Dr. Anjali Mehta' })
      expect(component.liProgram).toBe(component.liProgram)
    })

    it('no program card without the program\'s name', () => {
      selectWithBatch(7)
      expect(component.liProgram).toBeNull()
    })

    it('Back to Program opens the program at its batch; Back to Home goes home', () => {
      selectWithBatch(7)
      const router = TestBed.inject(Router) as any
      component.liBackToProgram()
      expect(router.navigate).toHaveBeenCalledWith(['/app/toc', 'do_prog', 'overview'], { queryParams: { batchId: 'b1' } })
      component.liBackToHome()
      expect(router.navigateByUrl).toHaveBeenCalledWith('/page/home')
    })

    afterEach(() => jest.restoreAllMocks())

    function withStart(startDate: any) {
      component.widgetData = { identifier: 'do_session_1', content: { ...CONTENT, sessionData: { ...SESSION, startDate } } }
    }

    it('the session day comes from the server date: today, upcoming, past', () => {
      selectWithBatch(7)
      const stage = () => fixture.debugElement.query(By.css('sb-uic-li-participant'))
      expect(component.liDay).toBe('today')
      expect(stage().properties['sessionDay']).toBe('today')

      serverNow = new Date(2026, 11, 3, 23, 59).getTime()
      fixture.detectChanges()
      expect(component.liDay).toBe('upcoming')
      expect(stage().properties['sessionDay']).toBe('upcoming')

      serverNow = new Date(2026, 11, 5, 0, 1).getTime()
      fixture.detectChanges()
      expect(component.liDay).toBe('past')
      expect(stage().properties['sessionDay']).toBe('past')
    })

    it('reads a start date with a time part, and gives no day without a usable date', () => {
      withStart('2026-12-04T00:00:00Z')
      expect(component.liDay).toBe('today')
      withStart('')
      expect(component.liDay).toBeNull()
      withStart(undefined)
      expect(component.liDay).toBeNull()
      withStart('04/12/2026')
      expect(component.liDay).toBeNull()
    })

    it('keeps the placeholder when the URL has no batch', () => {
      selectWithBatch(7, { collectionId: 'do_prog' })
      expect(fixture.nativeElement.querySelector('sb-uic-li-participant')).toBeNull()
      expect(text('.stage__heading')).toBe('Live interaction will open here')
    })
  })

  it('a Live Interaction without groupId → "can\'t be played here"', () => {
    select(8)
    expect(component.stage.view).toBe('unknown')
    expect(text('.stage__heading')).toBe('This resource can’t be played here')
    expect(fixture.nativeElement.querySelector('.stage__action')).toBeNull()
  })

  it('unknown → "can\'t be played here" with Open in new tab when there is a link', () => {
    select(9)
    expect(component.stage.view).toBe('unknown')
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.stage__action')
    expect(link.textContent).toContain('Open in new tab')
    expect(link.getAttribute('href')).toBe('https://example.org/m')
  })

  it('switching resources tears the old player down and creates a new one', () => {
    select(2)
    const first = playerHost()
    const firstConfig = component.stage.player
    fixture.detectChanges()
    expect(playerHost()).toBe(first) // stable while the selection is unchanged

    select(3)
    expect(component.stage.player).not.toBe(firstConfig)
    expect(first!.isConnected).toBe(false)
    expect(playerHost()!.getAttribute('data-player')).toBe('playerYoutube')

    select(4)
    expect(playerHost()).toBeNull()
  })

  it('plays an old TOC push of sessionContentData as html', () => {
    select(null)
    sessionContentData.next({ sessionContentDetail: `${CS}/legacy.html` })
    fixture.detectChanges()
    expect(component.stage.view).toBe('html')
    expect(fixture.nativeElement.querySelector('.stage__frame iframe').src).toContain('legacy.html')

    sessionContentData.next({})
    fixture.detectChanges()
    expect(component.stage.view).toBe('empty')
  })

  it('shows the session details under the stage only while no resource is selected', () => {
    select(null)
    expect(text('.session-details__title')).toBe('Session 1 Training')
    expect(text('.session-details__meta')).toContain('Dec 4, 2026')
    expect(text('.session-details__meta')).toContain('10:00 AM – 12:00 PM')
    expect(text('.session-details__description')).toBe('What we cover')
    expect(fixture.nativeElement.querySelector('ws-widget-attendance-card')).toBeTruthy()

    select(7)
    expect(component.stage.view).not.toBe('empty')
    expect(fixture.nativeElement.querySelector('.session-details')).toBeNull()
    expect(fixture.nativeElement.querySelector('ws-widget-attendance-card')).toBeNull()

    select(null)
    expect(fixture.nativeElement.querySelector('ws-widget-attendance-card')).toBeTruthy()
  })

  it('marks a session on today\'s server date with the Today badge, and no other day', () => {
    select(null)
    expect(text('.session-details__today')).toBe('Today')

    component.widgetData = { identifier: 'do_session_1', content: { ...CONTENT, sessionData: { ...SESSION, startDate: '2026-12-05' } } }
    fixture.detectChanges()
    expect(text('.session-details__meta')).toContain('Dec 5, 2026')
    expect(fixture.nativeElement.querySelector('.session-details__today')).toBeNull()
  })

  it('says "This session isn\'t available" when the route found no session', () => {
    component.widgetData = { identifier: 'do_x', content: { identifier: 'do_x', sessionData: null }, sessionUnavailable: true }
    select(0)
    expect(text('.stage--message .stage__heading')).toBe('This session isn’t available')
    expect(fixture.nativeElement.querySelector('.session-details')).toBeNull()
  })

  it('picks up the batch session once the route has read the batch', () => {
    component.widgetData = { identifier: 'do_session_1', content: { identifier: 'do_session_1', name: 'Session 1 Training' } }
    select(0)
    expect(component.stage.view).toBe('empty')
    component.widgetData.content = CONTENT
    fixture.detectChanges()
    expect(component.stage.view).toBe('video')
  })
})
