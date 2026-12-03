import { Injectable } from '@angular/core'
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse } from '@angular/common/http'
import { Observable } from 'rxjs'
import { map } from 'rxjs/operators'

/** the demo resource's title */
export const LI_DEMO_RESOURCE_TITLE = 'Live Interaction (demo)'

/**
 * A Live Interaction resource as the Program Coordinator stores it on a batch session (PC batch spec: resources[] with
 * resourceType 'Live Interaction' and the question group's groupId). The groupId only names the demo run.
 */
export function liDemoResource(sessionId: string): any {
  return {
    resourceType: 'Live Interaction',
    resourceTitle: LI_DEMO_RESOURCE_TITLE,
    resourceLink: '',
    groupId: `demo-li-${sessionId || 'session'}`,
  }
}

/** a session that already has a Live Interaction keeps its own */
function hasLiveInteraction(session: any): boolean {
  return Array.isArray(session.resources) && session.resources.some((resource: any) =>
    resource && (resource.resourceType === 'Live Interaction' || resource.type === 'liveInteraction'))
}

/** every batch session in sessionDetails_v2 gets the demo resource first; returns whether anything changed */
function addToSessions(sessions: any[]): boolean {
  let changed = false
  sessions.forEach(session => {
    if (session && typeof session === 'object' && !hasLiveInteraction(session)) {
      session.resources = [liDemoResource(String(session.sessionId || '')), ...(Array.isArray(session.resources) ? session.resources : [])]
      changed = true
    }
  })
  return changed
}

/**
 * Walks a response body for batchAttributes.sessionDetails_v2 (the batch read, the enrolment list, …) and adds the demo
 * resource to each session. batchAttributes can come as a JSON string; it is parsed, changed and written back as one.
 * Returns whether anything changed. Depth-limited, so an odd body cannot run away.
 */
export function liAddDemoResources(node: any, depth = 0): boolean {
  if (!node || typeof node !== 'object' || depth > 8) {
    return false
  }
  let changed = false
  if (Array.isArray(node)) {
    node.forEach(item => {
      changed = liAddDemoResources(item, depth + 1) || changed
    })
    return changed
  }
  Object.keys(node).forEach(key => {
    const value = node[key]
    if (key === 'batchAttributes' && typeof value === 'string') {
      try {
        const parsed = JSON.parse(value)
        if (parsed && Array.isArray(parsed.sessionDetails_v2) && addToSessions(parsed.sessionDetails_v2)) {
          node[key] = JSON.stringify(parsed)
          changed = true
        }
      } catch {
        // not JSON: left as it is
      }
      return
    }
    if (key === 'sessionDetails_v2' && Array.isArray(value)) {
      changed = addToSessions(value) || changed
      return
    }
    changed = liAddDemoResources(value, depth + 1) || changed
  })
  return changed
}

/**
 * LI_LEARNER_DEMO only: every batch session shows a "Live Interaction (demo)" resource, so the learner's Live
 * Interaction can be tried on any Blended Program without authoring one. It changes responses on their way in;
 * nothing is sent or saved. Provided only while the demo is on (learner-li.providers.ts).
 */
@Injectable()
export class LearnerLiDemoInterceptor implements HttpInterceptor {
  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(request).pipe(map(event => {
      if (event instanceof HttpResponse && event.body && typeof event.body === 'object') {
        // the body was just parsed for this request and nothing has read it yet, so it is changed in place
        liAddDemoResources(event.body)
      }
      return event
    }))
  }
}
