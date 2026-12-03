import { LI_LEARNER_HOST, LIVE_INTERACTION_PLAY_CONFIG, LiLearnerSession } from '@sunbird-cb/live-interaction'
import { LI_SOCKET_MODE, learnerLiHostFactory, learnerLiPlayConfig, learnerLiveInteractionProviders } from './learner-li.providers'
import { LearnerLiHost } from './learner-li.host'

describe('learner Live Interaction providers', () => {
  it('provide the session at the root, the host and the socket settings, nothing simulated', () => {
    const providers = learnerLiveInteractionProviders() as any[]
    expect(providers).toContain(LiLearnerSession)
    expect(providers.some(item => item && item.provide === LI_LEARNER_HOST)).toBe(true)
    expect(providers.some(item => item && item.provide === LIVE_INTERACTION_PLAY_CONFIG)).toBe(true)
    expect(learnerLiPlayConfig()).toEqual({ socketMode: LI_SOCKET_MODE })
  })

  it('the host follows the socket mode: validate in pass mode, the room key in query mode', () => {
    const host = learnerLiHostFactory({} as any)
    expect(host instanceof LearnerLiHost).toBe(LI_SOCKET_MODE === 'pass')
    expect(typeof host.getRtsCode).toBe('function')
  })
})
