import { HttpClient } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router'
import { ConfigurationsService, DataTransferService, IResolveResponse } from '@sunbird-cb/utils-v2'
import { WidgetContentService } from '@sunbird-cb/toc'
import { EMPTY, forkJoin, Observable, of, throwError } from 'rxjs'
import { catchError, map, mergeMap, switchMap } from 'rxjs/operators'

const PROXIES_V8 = '/apis/proxies/v8'
const ENROLL_CONTENT_DATA = `${PROXIES_V8}/learner/course/v4/user/enrollment/details`
@Injectable()
export class AppEnrollmentResolverService {
    constructor(
        private configSvc: ConfigurationsService,
        private http: HttpClient,
        private dataTransfer: DataTransferService,
        private widgetContentSvc: WidgetContentService,
        private router: Router,
    ) { }

    private reEnrollInactiveCourses(courses: any[], parentCourseId: string): Observable<any[]> {
        if (!courses || !courses.length) {
            return of(courses)
        }

        const inactiveCourses = courses.filter((entry: any) =>
            entry.courseId !== parentCourseId &&
            entry.content && entry.content.primaryCategory === 'Course' &&
            entry.active === false,
        )

        if (!inactiveCourses.length) {
            return of(courses)
        }

        const reEnrollCalls$ = inactiveCourses.map((entry: any) => {
            const req = {
                request: {
                    courseId: entry.courseId,
                    batchId: entry.batchId,
                    recent_language: entry.recent_language || '',
                },
            }
            return this.widgetContentSvc.reEnroll(req).pipe(
                mergeMap((res: any) => res === 'SUCCESS'
                    ? of(entry)
                    : throwError(() => new Error(`Re-enroll failed for courseId ${entry.courseId}`))),
            )
        })

        return forkJoin(reEnrollCalls$).pipe(
            map((succeededEntries: any[]) => {
                succeededEntries.forEach((entry: any) => { entry.active = true })
                return courses
            }),
        )
    }

    /**
     * The player may only be opened for a collection the learner is enrolled in. Public and
     * preview links never get here (resolve returns early); these skip the check too: an
     * individual resource (no collectionId) and the pre-assessment the TOC opens before enrolment.
     */
    private mustBeEnrolled(route: ActivatedRouteSnapshot): boolean {
        const params = route.queryParams || {}
        return !!params.collectionId && params.preAssessment !== 'true'
    }

    /** A learner's enrolment record for the collection, matched the way the viewer and TOC match it. */
    private hasEnrollment(courses: any[], route: ActivatedRouteSnapshot): boolean {
        const ids = [route.queryParams.collectionId, route.queryParams.MLId].filter(Boolean)
        return (courses || []).some((c: any) => c && ids.some((id: string) =>
            c.courseId === id || c.collectionId === id || c.identifier === id
            || (c.content && c.content.identifier === id)))
    }

    /** Sends the learner to the collection's TOC and cancels the player navigation. */
    private redirectToToc(collectionId: string): Observable<never> {
        this.router.navigate(['/app/toc', collectionId, 'overview'])
        return EMPTY
    }

    resolve(
        _route: ActivatedRouteSnapshot,
        _state: RouterStateSnapshot,
    ): Observable<IResolveResponse<any>> {
        let userId
        if (this.configSvc.userProfile) {
            userId = this.configSvc.userProfile.userId || ''
        }

        if (window.location.href.includes('/public/') || window.location.href.includes('&preview=true')) {
            return of({ error: null, data: null })
        }

        const parentCourseId = _route.queryParams.collectionId
        const mustBeEnrolled = this.mustBeEnrolled(_route)

        // the cache is kept by the TOC for the course it last showed; when it has no record for
        // this collection it may be another course's list, so ask the server instead
        const enrollData = this.dataTransfer.getEnrollData()
        if (enrollData && enrollData.length && (!mustBeEnrolled || this.hasEnrollment(enrollData, _route))) {
            return this.reEnrollInactiveCourses(enrollData, parentCourseId).pipe(
                map((courses: any[]) => {
                    this.dataTransfer.setEnrollData(courses)
                    return { data: { courses }, error: null }
                }),
                catchError((error: any) => {
                    // tslint:disable-next-line: no-console
                    console.error('AppEnrollmentResolverService: re-enroll failed (cache path)', error)
                    return of({ error, data: null })
                }),
            )
        }

        const request: any = {
            'request': {
                'retiredCoursesEnabled': true,
                'courseId': [parentCourseId],
            },
        }
        return this.http.post(`${ENROLL_CONTENT_DATA}/${userId}`, request).pipe(
            catchError((error: any) => {
                // tslint:disable-next-line: no-console
                console.error('AppEnrollmentResolverService: enrollment fetch failed', error)
                // without the enrolment record the player cannot be opened for a collection
                return mustBeEnrolled ? this.redirectToToc(parentCourseId) : of({ error, data: null, failed: true })
            }),
            switchMap((rData: any) => {
                if (rData && rData.failed) {
                    return of({ error: rData.error, data: null })
                }
                const fetched = rData && rData.result && rData.result.courses
                if (mustBeEnrolled && !this.hasEnrollment(fetched, _route)) {
                    return this.redirectToToc(parentCourseId)
                }
                if (!(fetched && fetched.length)) {
                    return of({ data: rData.result, error: null })
                }
                return this.reEnrollInactiveCourses(fetched, parentCourseId).pipe(
                    map((courses: any[]) => {
                        this.dataTransfer.setEnrollData(courses)
                        return { data: { ...rData.result, courses }, error: null }
                    }),
                    catchError((error: any) => {
                        // tslint:disable-next-line: no-console
                        console.error('AppEnrollmentResolverService: re-enroll failed (fresh-fetch path)', error)
                        return of({ error, data: null })
                    }),
                )
            }),
        )
    }
}
