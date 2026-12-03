import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable, of, throwError } from 'rxjs'
import { catchError, map } from 'rxjs/operators'
import {
  LiContext,
  LiJoinOptions,
  LiRunStatus,
  RtsJoinResult,
  liJoinResultFrom,
  liRunStatusFromJoin,
  liRunStatusFromRefusal,
  liValidateBody,
  liValidatePath,
} from '@sunbird-cb/live-interaction'

/**
 * Where the RTS validate API is reached from the portal: through the portal proxy, which carries the signed-in user's
 * session (token) to the service. The service's own route is
 * /rtsapi/v1/program/{programId}/batch/{batchId}/session/{sessionId}/groups/{groupId}/validate (protocol §1.1).
 */
export const LEARNER_LI_VALIDATE_BASE = '/apis/proxies/v8/rtsapi/v1'

/**
 * The learner portal's Live Interaction host in pass mode (cb-ext-rts-service RTS-WebSocket-Protocol.md §1.1): before
 * every connect, validate (action JOIN) for a single-use pass, then the socket at the returned wsUrl with ?pass=. The
 * "join code" is the context as validate's path. The status before Join comes from validate too: its liveStatus, or a
 * 409 (not live yet, run ended).
 */
@Injectable()
export class LearnerLiHost {
  constructor(private readonly http: HttpClient) { }

  getRtsCode(ctx: LiContext): Observable<string> {
    return of(liValidatePath(ctx))
  }

  join(rtsCode: string, options?: LiJoinOptions): Observable<RtsJoinResult> {
    return this.http.post<any>(`${LEARNER_LI_VALIDATE_BASE}/${rtsCode}/validate`, liValidateBody(options || { role: 'PARTICIPANT' }))
      .pipe(map(body => liJoinResultFrom(body)))
  }

  /** the run's status without joining (an unused pass expires by itself in 60 s) */
  getStatus(ctx: LiContext): Observable<LiRunStatus> {
    return this.join(liValidatePath(ctx), { role: 'PARTICIPANT' }).pipe(
      map(join => liRunStatusFromJoin(join)),
      catchError(error => {
        const status = liRunStatusFromRefusal(error)
        return status ? of(status) : throwError(error)
      }),
    )
  }
}
