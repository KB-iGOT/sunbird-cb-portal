import { of } from 'rxjs'
import { LEARNER_LI_VALIDATE_URL, LearnerLiHost } from './learner-li.host'

describe('LearnerLiHost (pass mode)', () => {
  const ctx = { programId: 'do_P1', batchId: 'B1', sessionId: 'S1', groupId: 'grp_A' }
  const path = 'program/do_P1/batch/B1/session/S1/groups/grp_A'
  const envelope = { result: { pass: 'p-1', wsUrl: '/rts/ws', role: 'PARTICIPANT', liveStatus: 'LIVE', roomKey: 'k' } }

  function make(post: jest.Mock): LearnerLiHost {
    return new LearnerLiHost({ post } as any)
  }

  const read = (source: any) => {
    let value: any
    let failed: any
    source.subscribe({ next: (item: any) => value = item, error: (error: any) => failed = error })
    return failed ? { failed } : value
  }

  it('the join code is validate\'s path', () => {
    expect(read(make(jest.fn()).getRtsCode(ctx))).toBe(path)
  })

  it('join: connect with the ids and action JOIN (no view) through the portal proxy, then the pass and wsUrl', () => {
    const post = jest.fn(() => of(envelope))
    expect(read(make(post).join(path, { role: 'PARTICIPANT' }))).toEqual(expect.objectContaining({ pass: 'p-1', wsUrl: '/rts/ws' }))
    expect(LEARNER_LI_VALIDATE_URL).toBe('/apis/proxies/v8/rts/v1/live-interaction/connect')
    expect(post).toHaveBeenCalledWith(LEARNER_LI_VALIDATE_URL, { request: {
      programId: 'do_P1', batchId: 'B1', sessionId: 'S1', rtsQuestionGroupId: 'grp_A', action: 'JOIN',
    } })
  })

  it('join: sends the learner\'s 6-digit code as rtsCode', () => {
    const post = jest.fn(() => of(envelope))
    read(make(post).join(path, { role: 'PARTICIPANT', rtsCode: '054105' }))
    expect(post).toHaveBeenCalledWith(LEARNER_LI_VALIDATE_URL, { request: {
      programId: 'do_P1', batchId: 'B1', sessionId: 'S1', rtsQuestionGroupId: 'grp_A', action: 'JOIN', rtsCode: '054105',
    } })
  })

  it('join: refuses a code that is not a validate path, without a call', () => {
    const post = jest.fn()
    expect(read(make(post).join('482761'))).toEqual({ failed: expect.any(Error) })
    expect(post).not.toHaveBeenCalled()
  })

  it('has no status lookup, so nothing is called before Join', () => {
    const post = jest.fn()
    const host: any = make(post)
    expect(host.getStatus).toBeUndefined()
    read(host.getRtsCode(ctx))
    expect(post).not.toHaveBeenCalled()
  })
})
