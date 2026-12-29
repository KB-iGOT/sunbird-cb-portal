import type { ActivatedRoute } from '@angular/router'
import * as _ from 'lodash'

/**
 * Pure helpers of the role based Events configuration (see EventsConfigService). Kept free of
 * Angular and library imports so pages and specs can use them without loading the form service.
 */

/**
 * Default URLs of the Events module APIs, by the key a form uses in its `apiConfig` block.
 * Placeholders `<userId>`, `<eventId>`, `<batchId>` and `<contentId>` are filled in per call.
 */
export const DEFAULT_EVENT_API_URLS = {
  eventRead: '/apis/proxies/v8/event/v4/read/<eventId>',
  eventSearch: '/apis/proxies/v8/sunbirdigot/search',
  enrollEvent: '/apis/proxies/v8/event/batch/enroll',
  eventProgressUpdate: 'apis/proxies/v8/eventprogress/v1/event/state/update',
  eventStateRead: 'apis/proxies/v8/user/event/state/read?batchId=<batchId>&eventId=<eventId>',
  enrollSummary: 'apis/proxies/v8/user/events/enroll/summary',
  allEventEnrollList: '/apis/proxies/v8/v1/user/events/list/<userId>',
  isEnrolled: '/apis/proxies/v8/user/event/read/<userId>?eventId=<eventId>&batchId=<batchId>',
  userEnrollEventList: '/apis/proxies/v8/user/events/v2/list/<userId>',
  trendingEvents: '/apis/proxies/v8/user/mdo/trending/events',
  featuredEvents: '/apis/proxies/v8/user/featured/events',
  myEvents: '/apis/proxies/v8/user/events/list/<userId>',
  contentRead: '/apis/proxies/v8/content/v2/read/<contentId>',
  courseEnrollDetails: '/apis/proxies/v8/learner/course/v4/user/enrollment/details/<userId>',
  enrollCount: '/apis/proxies/v8/course/v1/batch/getParticipants',
  certificateDownload: '/apis/proxies/v8/certificate/dynamic/v1/generate',
}

export type TEventApiKey = keyof typeof DEFAULT_EVENT_API_URLS

/**
 * On/off flag at `path` of `config`, in the library form-config shape `{ "enabled": true | false }`
 * (as the TOC form's sections). Only `enabled: false` switches an element off; a missing entry stays on,
 * so forms written before these flags keep every section.
 */
export function isConfigEnabled(config: any, path: string | string[]): boolean {
  return _.get(config, [...(Array.isArray(path) ? path : _.toPath(path)), 'enabled']) !== false
}

/**
 * Page config of the event details page and the player: the `eventToc` form resolved on the route
 * (`tocPageData`), else the `events` form of the parent route (`pageData`)
 */
export function readEventPageConfig(route: ActivatedRoute | null | undefined): any {
  return route?.snapshot?.data?.['tocPageData']?.data
    ?? route?.parent?.snapshot?.data?.['pageData']?.data
    ?? {}
}

/** `url` with every `<name>` whose name is a key of `params` replaced by that value. */
export function fillApiUrl(url: string, params: { [name: string]: any } = {}): string {
  return url.replace(/<(\w+)>/g, (match: string, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? `${params[name]}` : match)
}

const lower = (value: any) => `${value}`.toLowerCase()

/**
 * Applies a form's base filters (e.g. only the events approved for volunteers) to a search request's
 * filters: a key the request leaves out or empty takes the base value; two lists keep only the
 * values in both (case-insensitive), or the base list when nothing is common, so a request can
 * narrow the base filters but never widen them.
 */
export function applyBaseFilters(filters: any, baseFilters: any): any {
  if (!baseFilters || typeof baseFilters !== 'object' || !Object.keys(baseFilters).length) {
    return filters
  }
  const merged: any = { ...(filters || {}) }
  Object.keys(baseFilters).forEach(key => {
    const base = baseFilters[key]
    const own = merged[key]
    const ownEmpty = own === undefined || own === null || own === '' || (Array.isArray(own) && !own.length)
    if (ownEmpty) {
      merged[key] = base
      return
    }
    if (Array.isArray(base)) {
      const ownList = Array.isArray(own) ? own : [own]
      const allowed = base.map(lower)
      const common = ownList.filter((value: any) => allowed.includes(lower(value)))
      merged[key] = common.length ? common : base
    }
  })
  return merged
}
