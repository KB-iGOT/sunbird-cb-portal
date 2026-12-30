import { NgZone } from '@angular/core'
import { LiLearnerSession } from '@sunbird-cb/live-interaction'
import { LearnerLiLifecycleService } from './learner-li-lifecycle.service'

describe('LearnerLiLifecycleService', () => {
  let warn: boolean
  let session: { warnOnUnload: () => boolean, leaveOnUnload: jest.Mock }
  let service: LearnerLiLifecycleService
  const zone = { runOutsideAngular: (run: () => void) => run() } as unknown as NgZone

  beforeEach(() => {
    warn = false
    session = { warnOnUnload: () => warn, leaveOnUnload: jest.fn() }
    service = new LearnerLiLifecycleService(session as unknown as LiLearnerSession, zone)
    service.start()
  })

  afterEach(() => service.ngOnDestroy())

  function beforeUnload(): Event {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event
  }

  it('asks before refresh / close only while in the live room', () => {
    expect(beforeUnload().defaultPrevented).toBe(false)
    warn = true
    expect(beforeUnload().defaultPrevented).toBe(true)
  })

  it('sends LEAVE when the page goes (logout\'s redirect included)', () => {
    window.dispatchEvent(new Event('pagehide'))
    expect(session.leaveOnUnload).toHaveBeenCalledTimes(1)
  })

  it('listens once, and stops on destroy', () => {
    service.start()
    window.dispatchEvent(new Event('pagehide'))
    expect(session.leaveOnUnload).toHaveBeenCalledTimes(1)
    service.ngOnDestroy()
    window.dispatchEvent(new Event('pagehide'))
    expect(session.leaveOnUnload).toHaveBeenCalledTimes(1)
  })
})
