import { of, throwError } from 'rxjs'
import { LEARNER_LI_VALIDATE_BASE, LearnerLiHost } from './learner-li.host'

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

  it('join: validate with action JOIN through the portal proxy, then the pass and wsUrl', () => {
    const post = jest.fn(() => of(envelope))
    expect(read(make(post).join(path, { role: 'PARTICIPANT' }))).toEqual(expect.objectContaining({ pass: 'p-1', wsUrl: '/rts/ws' }))
    expect(post).toHaveBeenCalledWith(`${LEARNER_LI_VALIDATE_BASE}/${path}/validate`, { request: { action: 'JOIN', view: 'DECK' } })
  })

  it('status before Join: liveStatus, or WAITING / ENDED from a 409; other errors pass through', () => {
    expect(read(make(jest.fn(() => of(envelope))).getStatus(ctx))).toBe('LIVE')
    const refused = (err: string) => jest.fn(() => throwError({ status: 409, error: { params: { err } } }))
    expect(read(make(refused('RTS_SESSION_NOT_LIVE')).getStatus(ctx))).toBe('WAITING')
    expect(read(make(refused('RTS_RUN_ENDED')).getStatus(ctx))).toBe('ENDED')
    const forbidden = jest.fn(() => throwError({ status: 403, error: { params: { err: 'RTS_NOT_ENROLLED' } } }))
    expect(read(make(forbidden).getStatus(ctx))).toEqual({ failed: expect.objectContaining({ status: 403 }) })
  })
})
