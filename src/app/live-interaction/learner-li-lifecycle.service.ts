import { Injectable, NgZone, OnDestroy } from '@angular/core'
import { LiLearnerSession } from '@sunbird-cb/live-interaction'

/**
 * The page-level rules of the learner's Live Interaction (learner spec §3.3 rules, runtime spec R12), for the window:
 * - refresh or closing the tab while in the live room: the browser asks first (beforeunload);
 * - the page going (pagehide: confirmed refresh or close, logout's redirect): LEAVE is sent while the socket is there.
 * Leaving the player inside the app is not leaving: the run carries on in the PiP.
 */
@Injectable()
export class LearnerLiLifecycleService implements OnDestroy {
  private started = false
  private readonly onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (this.session.warnOnUnload()) {
      // the browser shows its own "Leave site?" text
      event.preventDefault()
      event.returnValue = ''
    }
  }
  private readonly onPageHide = () => this.session.leaveOnUnload()

  constructor(private readonly session: LiLearnerSession, private readonly zone: NgZone) { }

  /** listen to the window; once */
  start(): void {
    if (this.started || typeof window === 'undefined') {
      return
    }
    this.started = true
    // outside Angular: these fire on the way out and need no change detection
    this.zone.runOutsideAngular(() => {
      window.addEventListener('beforeunload', this.onBeforeUnload)
      window.addEventListener('pagehide', this.onPageHide)
    })
  }

  ngOnDestroy(): void {
    if (this.started && typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.onBeforeUnload)
      window.removeEventListener('pagehide', this.onPageHide)
    }
  }
}
