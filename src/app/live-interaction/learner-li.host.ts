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
 * { request: { programId, batchId, sessionId, rtsQuestionGroupId, action: 'JOIN' } } (no rtsCode: the portal turns the
 * join code off; no view).
 */
export const LEARNER_LI_VALIDATE_URL = `/apis/proxies/v8${LI_VALIDATE_BODY_PATH}`

/**
 * The learner portal's Live Interaction host in pass mode (cb-ext-rts-service RTS-WebSocket-Protocol.md §1.1): before
 * every connect, validate (action JOIN) for a single-use pass, then the socket at the returned wsUrl with ?pass=. The
 * "join code" is the context as validate's path (no network call); join reads the ids back from it into the body.
 * There is no getStatus. On the session day the participant joins on load (once per context), so validate runs then and
 * the learner lands on the live screen, "coordinator has not started" or "session is completed". On any other day
 * nothing is called on load: the learner sees Join, and validate runs only on Join.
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
