import { HttpRequest, HttpResponse } from '@angular/common/http'
import { of } from 'rxjs'
import { LI_DEMO_RESOURCE_TITLE, LearnerLiDemoInterceptor, liAddDemoResources, liDemoResource } from './learner-li-demo.interceptor'

describe('LearnerLiDemoInterceptor (LI_LEARNER_DEMO)', () => {
  const pdf = { resourceType: 'Attachment(PDF,DOC)', resourceTitle: 'Slides', resourceLink: 'https://x/s.pdf' }

  it('puts the demo Live Interaction first on every batch session (batch read)', () => {
    const body = { result: { response: { batchAttributes: { sessionDetails_v2: [
      { sessionId: 's1', resources: [pdf] },
      { sessionId: 's2' },
    ] } } } }
    expect(liAddDemoResources(body)).toBe(true)
    const sessions = body.result.response.batchAttributes.sessionDetails_v2 as any[]
    expect(sessions[0].resources).toEqual([liDemoResource('s1'), pdf])
    expect(sessions[1].resources).toEqual([liDemoResource('s2')])
    expect(sessions[0].resources[0]).toEqual({
      resourceType: 'Live Interaction', resourceTitle: LI_DEMO_RESOURCE_TITLE, resourceLink: '', groupId: 'demo-li-s1',
    })
  })

  it('finds the sessions in the enrolment list too, and in a batchAttributes sent as a JSON string', () => {
    const body = { result: { courses: [
      { batch: { batchAttributes: { sessionDetails_v2: [{ sessionId: 's1' }] } } },
      { batch: { batchAttributes: JSON.stringify({ sessionDetails_v2: [{ sessionId: 's9' }] }) } },
    ] } }
    liAddDemoResources(body)
    expect((body.result.courses[0].batch.batchAttributes as any).sessionDetails_v2[0].resources[0].groupId).toBe('demo-li-s1')
    const parsed = JSON.parse(body.result.courses[1].batch.batchAttributes as string)
    expect(parsed.sessionDetails_v2[0].resources[0].groupId).toBe('demo-li-s9')
  })

  it('leaves a session that already has a Live Interaction alone, and adds the demo only once', () => {
    const own = { resourceType: 'Live Interaction', resourceTitle: 'Real poll', groupId: 'g1' }
    const body = { sessionDetails_v2: [{ sessionId: 's1', resources: [own] }, { sessionId: 's2' }] }
    liAddDemoResources(body)
    liAddDemoResources(body)
    expect(body.sessionDetails_v2[0].resources).toEqual([own])
    expect((body.sessionDetails_v2[1] as any).resources).toHaveLength(1)
  })

  it('changes nothing in a body without batch sessions', () => {
    const body = { result: { content: { identifier: 'do_1', children: [] } } }
    expect(liAddDemoResources(body)).toBe(false)
    expect(liAddDemoResources(null)).toBe(false)
    expect(liAddDemoResources('text')).toBe(false)
  })

  it('applies to the responses passing through', done => {
    const body = { result: { response: { batchAttributes: { sessionDetails_v2: [{ sessionId: 's1' }] } } } }
    const interceptor = new LearnerLiDemoInterceptor()
    interceptor.intercept(new HttpRequest('GET', '/apis/batch/read'), { handle: () => of(new HttpResponse({ body })) })
      .subscribe(event => {
        const sessions = (event as HttpResponse<any>).body.result.response.batchAttributes.sessionDetails_v2
        expect(sessions[0].resources[0].resourceType).toBe('Live Interaction')
        done()
      })
  })
})
