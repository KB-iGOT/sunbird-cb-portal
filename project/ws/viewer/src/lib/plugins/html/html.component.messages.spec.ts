// Same stubs as html.component.launch.spec.ts
jest.mock('@sunbird-cb/collection', () => ({
  NsContent: {
    EPrimaryCategory: { RESOURCE: 'Learning Resource' },
    EMimeTypes: { ZIP: 'application/zip' },
  },
}),          { virtual: true })
jest.mock('@sunbird-cb/toc', () => ({
  AppTocService: class AppTocService { },
  WidgetContentService: class WidgetContentService { },
  ViewerUtilService: class ViewerUtilService { },
}))

import { HtmlComponent } from './html.component'

/**
 * Window messages as content interact telemetry: only the content's own messages raise one, and a destroyed viewer
 * stops listening. Before, every window message (chatbot, accessibility widget, other frames) raised an event, and
 * every viewer ever created kept its listener, so the telemetry API was called over and over on the player page.
 */
describe('HtmlComponent window messages', () => {
  let events: { raiseInteractTelemetry: jest.Mock }
  let created: HtmlComponent[]

  /** a window chain: child.parent === parent; the top's parent is itself */
  function fakeWindow(parent?: any): any {
    const win: any = {}
    win.parent = parent || win
    return win
  }

  function make(): HtmlComponent {
    const component = new HtmlComponent(
      null as any, {} as any, { suppressProgressApi: false } as any, null as any, {} as any, null as any,
      events as any, { snapshot: { queryParams: {} } } as any, {} as any, null as any, {} as any, {} as any,
    )
    component.htmlContent = { identifier: 'do_1', primaryCategory: 'Learning Resource', version: 1 } as any
    created.push(component)
    return component
  }

  function withFrame(component: HtmlComponent, contentWindow: any): void {
    component.iframeElem = { nativeElement: { contentWindow } } as any
  }

  function post(data: any, source: any): void {
    window.dispatchEvent(new MessageEvent('message', { data, source }))
  }

  beforeEach(() => {
    events = { raiseInteractTelemetry: jest.fn() }
    created = []
  })

  afterEach(() => {
    created.forEach(component => window.removeEventListener('message', (component as any).messageHandler))
  })

  it('raises an interact event for a message from the content\'s frame', () => {
    const frame = fakeWindow()
    withFrame(make(), frame)
    post({ event: 'courseNext', id: 'slide-2' }, frame)
    expect(events.raiseInteractTelemetry).toHaveBeenCalledTimes(1)
    expect(events.raiseInteractTelemetry.mock.calls[0][0]).toEqual({ type: 'courseNext', subType: 'scorm', id: 'do_1' })
  })

  it('accepts a frame nested in the content (a SCORM driver hosting the package)', () => {
    const frame = fakeWindow()
    withFrame(make(), frame)
    post('coursePrev', fakeWindow(fakeWindow(frame)))
    expect(events.raiseInteractTelemetry).toHaveBeenCalledTimes(1)
    expect(events.raiseInteractTelemetry.mock.calls[0][0].type).toBe('coursePrev')
  })

  it('ignores messages from anywhere else: other frames, the page itself, no source', () => {
    withFrame(make(), fakeWindow())
    post({ event: 'resize' }, fakeWindow())
    post({ event: 'widget' }, window)
    post({ event: 'nosource' }, null)
    expect(events.raiseInteractTelemetry).not.toHaveBeenCalled()
  })

  it('ignores everything before the content frame is there', () => {
    make()
    post({ event: 'early' }, fakeWindow())
    expect(events.raiseInteractTelemetry).not.toHaveBeenCalled()
  })

  it('ignores an empty message from the content', () => {
    const frame = fakeWindow()
    withFrame(make(), frame)
    post(null, frame)
    post('', frame)
    expect(events.raiseInteractTelemetry).not.toHaveBeenCalled()
  })

  it('accepts the window openInNewTab opened, for content that can\'t be framed', () => {
    const component = make()
    const popup = fakeWindow()
    ;(component as any).contentPopup = popup
    post({ event: 'courseNext' }, popup)
    expect(events.raiseInteractTelemetry).toHaveBeenCalledTimes(1)
  })

  it('stops listening when destroyed, so a later viewer does not raise each message twice', () => {
    const first = make()
    const frame = fakeWindow()
    withFrame(first, frame)
    const remove = jest.spyOn(window, 'removeEventListener')
    // the teardown parts this test is not about
    ;(first as any).raiseRealTimeProgress = jest.fn()
    ;(first as any).clearScormStore = jest.fn()
    try {
      first.ngOnDestroy()
    } catch (_e) {
      // teardown of SCORM state with stubbed services; the listener is removed first
    }
    expect(remove).toHaveBeenCalledWith('message', (first as any).messageHandler)
    remove.mockRestore()

    const second = make()
    withFrame(second, frame)
    post({ event: 'courseNext' }, frame)
    expect(events.raiseInteractTelemetry).toHaveBeenCalledTimes(1)
  })
})
