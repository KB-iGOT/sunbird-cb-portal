import { LI_LEARNER_HOST, LIVE_INTERACTION_PLAY_CONFIG, LiLearnerSession } from '@sunbird-cb/live-interaction'
import {
  LI_SOCKET_MODE, learnerLiHostFactory, learnerLiLabelSource, learnerLiPlayConfig, learnerLiveInteractionProviders,
} from './learner-li.providers'
import { LearnerLiHost } from './learner-li.host'

describe('learner Live Interaction providers', () => {
  it('provide the session at the root, the host and the socket settings, nothing simulated', () => {
    const providers = learnerLiveInteractionProviders() as any[]
    expect(providers).toContain(LiLearnerSession)
    expect(providers.some(item => item && item.provide === LI_LEARNER_HOST)).toBe(true)
    expect(providers.some(item => item && item.provide === LIVE_INTERACTION_PLAY_CONFIG)).toBe(true)
    expect(learnerLiPlayConfig()).toEqual({ socketMode: LI_SOCKET_MODE, learnerJoinCode: false })
  })

  it('the host follows the socket mode: validate in pass mode, the room key in query mode', () => {
    const host = learnerLiHostFactory({} as any)
    expect(host instanceof LearnerLiHost).toBe(LI_SOCKET_MODE === 'pass')
    expect(typeof host.getRtsCode).toBe('function')
  })

  it('with ngx-translate, the labels come from liveinteraction.* in the i18n JSON', () => {
    const texts: { [key: string]: any } = { 'liveinteraction.learnerEndedTitle': 'Session complete!' }
    const translate: any = { instant: (key: string) => key in texts ? texts[key] : key }
    const config = learnerLiPlayConfig(translate)
    expect(config.socketMode).toBe(LI_SOCKET_MODE)
    const source = learnerLiLabelSource(translate)
    expect(source('learnerEndedTitle')).toBe('Session complete!')
    // a key the JSON lacks comes back as itself: the library's English stays
    expect(source('learnerLeave')).toBeNull()
    expect(typeof config.labelSource).toBe('function')
  })
})
