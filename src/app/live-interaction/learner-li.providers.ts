import { APP_INITIALIZER, Provider } from '@angular/core'
import { HTTP_INTERCEPTORS } from '@angular/common/http'
import {
  LIVE_INTERACTION_PLAY_CONFIG,
  LI_LEARNER_HOST,
  LI_RTS_CONNECTION_FACTORY,
  LiLearnerDemo,
  LiLearnerSession,
  liLearnerDemo,
} from '@sunbird-cb/live-interaction'
import { LearnerLiDemoInterceptor } from './learner-li-demo.interceptor'
import { LearnerLiLifecycleService } from './learner-li-lifecycle.service'

/**
 * Learner Live Interaction (LEARNER_OFFLINE_SESSION_SPEC.md §5.4, LI_LEARNER_DEMO). On: every Live Interaction resource
 * plays a scripted demo run (no backend), so the screens can be tried before the RTS join code (B1), the portal-proxy
 * join (B2) and the status lookup (B10) exist. Off: nothing is provided and the player keeps its placeholder.
 * Turn it off before release.
 */
export const LI_LEARNER_DEMO = true

let demo: LiLearnerDemo | null = null

/** one demo for the app: each Live Interaction gets its own scripted run, started the first time it is opened */
function learnerDemo(): LiLearnerDemo {
  if (!demo) {
    demo = liLearnerDemo()
  }
  return demo
}

/**
 * The learner's Live Interaction providers, for the app's root injector: LiLearnerSession must outlive the player
 * route, so the run carries on (and the PiP shows) when the learner leaves the player.
 */
export function learnerLiveInteractionProviders(): Provider[] {
  if (!LI_LEARNER_DEMO) {
    return []
  }
  return [
    { provide: LI_LEARNER_HOST, useFactory: () => learnerDemo().host },
    { provide: LI_RTS_CONNECTION_FACTORY, useFactory: () => learnerDemo().connectionFactory },
    // the demo answers at once, so the status can be asked for often
    { provide: LIVE_INTERACTION_PLAY_CONFIG, useValue: { statusPollMs: 2000 } },
    LiLearnerSession,
    // warn before refresh / close while in the live room, and send LEAVE when the page goes (logout included)
    LearnerLiLifecycleService,
    {
      provide: APP_INITIALIZER,
      multi: true,
      deps: [LearnerLiLifecycleService],
      useFactory: (lifecycle: LearnerLiLifecycleService) => () => lifecycle.start(),
    },
    // every batch session shows a "Live Interaction (demo)" resource to try it on
    { provide: HTTP_INTERCEPTORS, useClass: LearnerLiDemoInterceptor, multi: true },
  ]
}
