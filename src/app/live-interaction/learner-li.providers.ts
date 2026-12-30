import { APP_INITIALIZER, Optional, Provider } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { TranslateService } from '@ngx-translate/core'
import {
  LIVE_INTERACTION_PLAY_CONFIG,
  LI_LEARNER_HOST,
  LiLabelSource,
  LiLearnerHost,
  LiLearnerSession,
  LiPlayConfigInput,
  liQueryLearnerHost,
} from '@sunbird-cb/live-interaction'
import { LearnerLiHost } from './learner-li.host'
import { LearnerLiLifecycleService } from './learner-li-lifecycle.service'

/**
 * Learner Live Interaction (LEARNER_OFFLINE_SESSION_SPEC.md §5.4) on the RTS socket, for the Live Interaction resources
 * a coordinator adds to a batch session.
 *
 * The socket's way in. query: straight to the socket with the room and user in the URL,
 * `wss://<host>/rts/ws?roomKey=<key>&userId=<signed-in user>&name=<name>&role=PARTICIPANT` (protocol §1.3; the RTS
 * server must run with rts.auth.mode=dev). pass: JOIN through the portal proxy first
 * (POST /apis/proxies/v8/rts/v1/live-interaction/connect, LearnerLiHost), then the socket with ?pass=.
 */
export const LI_SOCKET_MODE: 'query' | 'pass' = 'pass'

/** the learner host: validate in pass mode, the room key in query mode */
export function learnerLiHostFactory(http: HttpClient): LiLearnerHost {
  return LI_SOCKET_MODE === 'pass' ? new LearnerLiHost(http) : liQueryLearnerHost()
}

/** the i18n section (assets/i18n/<lang>.json) holding the Live Interaction screens' text, one key per library label */
export const LI_I18N_SECTION = 'liveinteraction'

/**
 * The labels from the i18n JSON: `liveinteraction.<label>` in the current language. Read each time a screen shows a
 * label, so text loaded after start-up (or a language switch) shows; a key missing from the JSON keeps the library's
 * English.
 */
export function learnerLiLabelSource(translate: TranslateService): LiLabelSource {
  return key => {
    const fullKey = `${LI_I18N_SECTION}.${key}`
    const value = translate.instant(fullKey)
    return typeof value === 'string' && value !== fullKey ? value : null
  }
}

/**
 * The play settings: the socket in LI_SOCKET_MODE on the portal's own host (locally, the dev server proxies /rts), no
 * join code (Join connects at once; validate gets no rtsCode), and the labels from the i18n JSON when ngx-translate
 * is there
 */
export function learnerLiPlayConfig(translate?: TranslateService | null): LiPlayConfigInput {
  const config: LiPlayConfigInput = { socketMode: LI_SOCKET_MODE, learnerJoinCode: false }
  return translate ? { ...config, labelSource: learnerLiLabelSource(translate) } : config
}

/**
 * The learner's Live Interaction providers, for the app's root injector: LiLearnerSession must outlive the player
 * route, so the run carries on (and the PiP shows) when the learner leaves the player.
 */
export function learnerLiveInteractionProviders(): Provider[] {
  return [
    { provide: LI_LEARNER_HOST, useFactory: learnerLiHostFactory, deps: [HttpClient] },
    { provide: LIVE_INTERACTION_PLAY_CONFIG, useFactory: learnerLiPlayConfig, deps: [[new Optional(), TranslateService]] },
    LiLearnerSession,
    // warn before refresh / close while in the live room, and send LEAVE when the page goes (logout included)
    LearnerLiLifecycleService,
    {
      provide: APP_INITIALIZER,
      multi: true,
      deps: [LearnerLiLifecycleService],
      useFactory: (lifecycle: LearnerLiLifecycleService) => () => lifecycle.start(),
    },
  ]
}
