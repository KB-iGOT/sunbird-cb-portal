import { TEventApiKey } from './events-config.utils'

/** On/off flag in the library form-config shape (like the TOC form's sections). Missing = on */
export interface IEventsFlag {
  enabled: boolean
}

/** Which events form a route reads: `hub` = `events` form, `toc` = `eventToc` form */
export type TEventsFormScope = 'hub' | 'toc'

/**
 * `apiConfig.<key>`: whether the API is called and, optionally, its URL (`<userId>`, `<eventId>`, `<batchId>`,
 * `<contentId>` placeholders). Read with CommonMethodsService.getEnabledUrl, like the TOC and profile apiConfig
 */
export interface IEventsApiEntry {
  enabled: boolean
  url?: string
}

export type IEventsApiConfig = Partial<Record<TEventApiKey, IEventsApiEntry>>

/** A filter value listed by the form instead of the search facets */
export interface IEventsFilterValue {
  name: string
  count?: number
  enabled?: boolean
}

/** `viewAll.filters.<facetKey>`, facetKey being a `version2.filterFacetsData` key or `sourceName` */
export interface IEventsFilterConfig {
  enabled?: boolean
  /** true (default): values come from the search facets; false: from `values` */
  facetDriven?: boolean
  values?: (string | IEventsFilterValue)[]
}

/** `viewAll` block: the All events page */
export interface IEventsViewAllConfig {
  search?: IEventsFlag
  sort?: IEventsFlag
  filters?: { enabled?: boolean } & { [facetKey: string]: IEventsFilterConfig | boolean | undefined }
}

/** `events` form: events hub, view all, see all, my events */
export interface IEventsFormData {
  apiConfig?: IEventsApiConfig
  /** Filters every event search keeps, e.g. `{ resourceType: ['Webinar'] }` */
  eventSearch?: { baseFilters?: { [filter: string]: any } }
  viewAll?: IEventsViewAllConfig
  /** existing page keys: version2, banner, eventStrips, orderItems... */
  [key: string]: any
}

/** `eventToc` form: event details (TOC) page and event player */
export interface IEventTocFormData {
  apiConfig?: IEventsApiConfig
  /** sections of the details page, plus `rightMenu.<part>` */
  eventToc?: { [part: string]: IEventsFlag | { [part: string]: IEventsFlag } | undefined }
  /** parts of the player page */
  eventPlayer?: { [part: string]: IEventsFlag | undefined }
  /** existing page keys: enrollFlowItems, discussWidgetData, karmaPoints... */
  [key: string]: any
}
