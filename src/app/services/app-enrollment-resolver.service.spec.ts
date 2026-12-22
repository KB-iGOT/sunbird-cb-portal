import { of, throwError } from 'rxjs'
import { AppEnrollmentResolverService } from './app-enrollment-resolver.service'

const COURSE = 'do_course_1'
const ENROLLED = { courseId: COURSE, collectionId: COURSE, batchId: 'b1', active: true, content: { identifier: COURSE } }

function setup(opts: { cache?: any[] | null, post?: any } = {}) {
  const configSvc: any = { userProfile: { userId: 'u1' } }
  const http: any = { post: jest.fn().mockReturnValue(opts.post || of({ result: { courses: [] } })) }
  const dataTransfer: any = {
    getEnrollData: jest.fn().mockReturnValue(opts.cache === undefined ? null : opts.cache),
    setEnrollData: jest.fn(),
  }
  const widgetContentSvc: any = { reEnroll: jest.fn().mockReturnValue(of('SUCCESS')) }
  const router: any = { navigate: jest.fn() }
  const service = new AppEnrollmentResolverService(configSvc, http, dataTransfer, widgetContentSvc, router)
  return { service, http, dataTransfer, router }
}

function route(queryParams: any): any {
  return { queryParams }
}

/** Collects what the resolver emits and whether it completed. */
function run(obs: any) {
  const values: any[] = []
  let completed = false
  obs.subscribe({ next: (v: any) => values.push(v), complete: () => { completed = true } })
  return { values, completed }
}

describe('AppEnrollmentResolverService: player enrolment gate', () => {
  let consoleError: jest.SpyInstance

  // the resolver logs failed calls on purpose; keep that out of the test output
  beforeEach(() => { consoleError = jest.spyOn(console, 'error').mockImplementation(() => {}) })

  afterEach(() => {
    consoleError.mockRestore()
    window.history.pushState({}, '', '/')
  })

  it('lets an enrolled learner in, from a fresh fetch, and caches the list', () => {
    const { service, http, dataTransfer, router } = setup({ post: of({ result: { courses: [ENROLLED] } }) })
    const { values } = run(service.resolve(route({ collectionId: COURSE }), {} as any))
    expect(http.post).toHaveBeenCalledWith(
      expect.stringContaining('/u1'),
      { request: { retiredCoursesEnabled: true, courseId: [COURSE] } },
    )
    expect(values[0].data.courses).toEqual([ENROLLED])
    expect(dataTransfer.setEnrollData).toHaveBeenCalledWith([ENROLLED])
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('sends a learner with no enrolment record back to the TOC and cancels the navigation', () => {
    const { service, router } = setup({ post: of({ result: { courses: [] } }) })
    const { values, completed } = run(service.resolve(route({ collectionId: COURSE, batchId: 'b1' }), {} as any))
    expect(router.navigate).toHaveBeenCalledWith(['/app/toc', COURSE, 'overview'])
    expect(values).toEqual([])
    expect(completed).toBe(true)
  })

  it('sends the learner to the TOC when the enrolment call fails', () => {
    const { service, router } = setup({ post: throwError(() => new Error('500')) })
    const { values } = run(service.resolve(route({ collectionId: COURSE }), {} as any))
    expect(router.navigate).toHaveBeenCalledWith(['/app/toc', COURSE, 'overview'])
    expect(values).toEqual([])
    expect(consoleError).toHaveBeenCalledWith('AppEnrollmentResolverService: enrollment fetch failed', expect.any(Error))
  })

  it('uses the cache without a call when it holds this collection', () => {
    const { service, http, router } = setup({ cache: [ENROLLED] })
    const { values } = run(service.resolve(route({ collectionId: COURSE }), {} as any))
    expect(http.post).not.toHaveBeenCalled()
    expect(values[0].data.courses).toEqual([ENROLLED])
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('asks the server when the cache holds another course only, and redirects if not enrolled', () => {
    const other = { ...ENROLLED, courseId: 'do_other', collectionId: 'do_other', content: { identifier: 'do_other' } }
    const { service, http, router } = setup({ cache: [other], post: of({ result: { courses: [] } }) })
    run(service.resolve(route({ collectionId: COURSE }), {} as any))
    expect(http.post).toHaveBeenCalled()
    expect(router.navigate).toHaveBeenCalledWith(['/app/toc', COURSE, 'overview'])
  })

  it('accepts a record for the language variant (MLId)', () => {
    const variant = { courseId: 'do_ml', collectionId: 'do_ml', content: { identifier: 'do_ml' } }
    const { service, router } = setup({ post: of({ result: { courses: [variant] } }) })
    const { values } = run(service.resolve(route({ collectionId: COURSE, MLId: 'do_ml' }), {} as any))
    expect(router.navigate).not.toHaveBeenCalled()
    expect(values[0].data.courses).toEqual([variant])
  })

  it('lets an individual resource (no collectionId) play without an enrolment', () => {
    const { service, router } = setup({ post: of({ result: { courses: [] } }) })
    const { values } = run(service.resolve(route({ primaryCategory: 'Learning Resource' }), {} as any))
    expect(router.navigate).not.toHaveBeenCalled()
    expect(values.length).toBe(1)
  })

  it('lets the pre-assessment play before enrolment', () => {
    const { service, router } = setup({ post: of({ result: { courses: [] } }) })
    const { values } = run(service.resolve(route({ collectionId: COURSE, preAssessment: 'true' }), {} as any))
    expect(router.navigate).not.toHaveBeenCalled()
    expect(values.length).toBe(1)
  })

  it('lets public and preview links play without an enrolment call', () => {
    window.history.pushState({}, '', '/public/viewer/html/do_1?collectionId=' + COURSE)
    const { service, http, router } = setup()
    const { values } = run(service.resolve(route({ collectionId: COURSE }), {} as any))
    expect(values[0]).toEqual({ error: null, data: null })
    expect(http.post).not.toHaveBeenCalled()
    expect(router.navigate).not.toHaveBeenCalled()

    window.history.pushState({}, '', '/viewer/html/do_1?collectionId=' + COURSE + '&preview=true')
    const second = setup()
    expect(run(second.service.resolve(route({ collectionId: COURSE }), {} as any)).values[0]).toEqual({ error: null, data: null })
    expect(second.router.navigate).not.toHaveBeenCalled()
  })

  it('still returns the error, without redirecting, when re-enrolling another course fails', () => {
    const inactive = { courseId: 'do_child', batchId: 'b2', active: false, content: { primaryCategory: 'Course' } }
    const { service, router } = setup({ post: of({ result: { courses: [ENROLLED, inactive] } }) })
    ;(service as any).widgetContentSvc.reEnroll.mockReturnValue(of('FAILED'))
    const { values } = run(service.resolve(route({ collectionId: COURSE }), {} as any))
    expect(router.navigate).not.toHaveBeenCalled()
    expect(values[0].data).toBeNull()
    expect(values[0].error).toBeTruthy()
  })
})
