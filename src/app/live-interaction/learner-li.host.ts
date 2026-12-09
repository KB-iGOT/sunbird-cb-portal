import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable, of, throwError } from 'rxjs'
import { map } from 'rxjs/operators'
import {
  LI_VALIDATE_BODY_PATH,
  LiContext,
  LiJoinOptions,
  RtsJoinResult,
  liContextFromValidatePath,
  liJoinResultFrom,
  liValidatePath,
  liValidateRequestBody,
} from '@sunbird-cb/live-interaction'

/**
 * The RTS validate (connect) API from the portal, through the portal proxy, which carries the signed-in user's session
 * (token) to the service: POST /apis/proxies/v8/rts/v1/live-interaction/connect with
 * { request: { programId, batchId, sessionId, rtsQuestionGroupId, action: 'JOIN', rtsCode } } (rtsCode: the coordinator's
 * 6-digit code the learner types on the Started screen; no view).
 */
export const LEARNER_LI_VALIDATE_URL = `/apis/proxies/v8${LI_VALIDATE_BODY_PATH}`

/**
 * The learner portal's Live Interaction host in pass mode (cb-ext-rts-service RTS-WebSocket-Protocol.md §1.1): before
 * every connect, validate (action JOIN) for a single-use pass, then the socket at the returned wsUrl with ?pass=. The
 * "join code" is the context as validate's path (no network call); join reads the ids back from it into the body.
 * There is no getStatus: nothing is called on load. The learner sees Started with the code field, and validate runs
 * only on Join.
 */
@Injectable()
export class LearnerLiHost {
  constructor(private readonly http: HttpClient) { }

  getRtsCode(ctx: LiContext): Observable<string> {
    return of(liValidatePath(ctx))
  }

  join(rtsCode: string, options?: LiJoinOptions): Observable<RtsJoinResult> {
    const ctx = liContextFromValidatePath(rtsCode)
    if (!ctx) {
      return throwError(new Error('LearnerLiHost: not a validate path'))
    }
    return this.http.post<any>(LEARNER_LI_VALIDATE_URL, liValidateRequestBody(ctx, options || { role: 'PARTICIPANT' }))
      .pipe(map(body => liJoinResultFrom(body)))
  }
}
