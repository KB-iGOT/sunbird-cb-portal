import { Injectable } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { EMPTY, Observable, of, Subject } from 'rxjs'
import { environment } from 'src/environments/environment'
import { FormExtService } from '../../../routes/services/form-ext.service'
import { catchError, map } from 'rxjs/operators'
import { EventsConfigService } from './events-config.service'
import { applyBaseFilters, TEventApiKey } from './events-config.utils'
const API_END_POINTS = {
  CONTENT_STATE_UPDATE: (eventId: string) => `/apis/proxies/v8/event-progres/${eventId}`,
}

/**
 * The enrolment count (slots left / event full) is only needed for live Samuhik Charcha events,
 * so the count API is called for those alone.
 */
export function needsEnrollCount(eventData: any): boolean {
  const typeofEvent = String((eventData && eventData.typeofEvent) || '').trim().toLowerCase()
  const resourceType = String((eventData && eventData.resourceType) || '').trim().toLowerCase()
  return typeofEvent === 'live' && resourceType === 'samuhik charcha'
}

@Injectable({
  providedIn: 'root',
})
export class EventService {
  eventData: any
  eventEnrollEvent = new Subject()
  constructor(private http: HttpClient, private formSvc: FormExtService, private eventsConfigSvc: EventsConfigService) { }
  getKeySpeakerConfig: any = null
  /* tslint:disable */
  /** False when the role's form disables the API (`apiConfig.<key>.enabled: false`) */
  isApiEnabled(key: TEventApiKey): boolean {
    return this.eventsConfigSvc.isApiEnabled(key)
  }

  /**
   * Calls the API of `key` (URL from the role's form); a disabled API sends no request and the
   * observable completes without a value, or returns `disabled` when the caller needs one
   */
  private callApi<T>(key: TEventApiKey, params: { [name: string]: unknown }, send: (url: string) => Observable<T>,
                     disabled: Observable<T> = EMPTY): Observable<T> {
    const url = this.eventsConfigSvc.apiUrl(key, params)
    return url ? send(url) : disabled
  }

  getEventData(eventId: any): Observable<any> {
    return this.callApi('eventRead', { eventId }, url => this.http.get<any>(url))
  }

  /** Event search; the role's base filters (`eventSearch.baseFilters` of the events form) always apply */
  getEventsList(req: any): Observable<any> {
    return this.callApi('eventSearch', {}, url => this.http.post<any>(url, this.withBaseFilters(req)))
  }

  private withBaseFilters(req: any) {
    const baseFilters = this.eventsConfigSvc.baseFilters
    if (!baseFilters || !req?.request) {
      return req
    }
    return { ...req, request: { ...req.request, filters: applyBaseFilters(req.request.filters, baseFilters) } }
  }

  getPublicUrl(url: string): string {
    const mainUrl = url.split('/content').pop() || ''
    return `${environment.contentHost}/${environment.contentBucket}/content${mainUrl}`
  }

  AllEventEnrollList(userId: string): Observable<any> {
    return this.callApi('allEventEnrollList', { userId }, url => this.http.get<any>(url))
  }

  getUserEnrollEvents(userId: string, req: any): Observable<any> {
    return this.callApi('userEnrollEventList', { userId }, url => this.http.post<any>(url, req))
  }

  myEvents(userId: string, req: any): Observable<any> {
    return this.callApi('myEvents', { userId }, url => this.http.post<any>(url, req))
  }

  getIsEnrolled(userId: string, eventId: string, batchId?: string): Observable<any> {
    return this.callApi('isEnrolled', { userId, eventId, batchId }, url => this.http.get<any>(url))
  }

  enrollEvent(req: any): Observable<any> {
    return this.callApi('enrollEvent', {}, url => this.http.post<any>(url, req))
  }

  contentStateUpdate(req: any) {
    return this.http.patch<any>(`${API_END_POINTS.CONTENT_STATE_UPDATE}`, req)
  }

  saveEventProgressUpdate(req: any): Observable<any> {
    return this.callApi('eventProgressUpdate', {}, url => this.http.patch<any>(url, req))
  }

  eventStateRead(req: any): Observable<any> {
    const { batchId, eventId } = req
    return this.callApi('eventStateRead', { batchId, eventId }, url => this.http.post<any>(url, req))
  }

  getEventEngagements(): Observable<any> {
    return this.callApi('enrollSummary', {}, url => this.http.get<any>(url))
  }

  getTrendingEvents(): Observable<any> {
    return this.callApi('trendingEvents', {}, url => this.http.get<any>(url))
  }

  getFeaturedEvents(): Observable<any> {
    return this.callApi('featuredEvents', {}, url => this.http.get<any>(url))
  }

  async getKeySpeakerJson(): Promise<any> {
    if (!this.getKeySpeakerConfig) {
      this.getKeySpeakerConfig = {}
      const requestData: any = {
        'request': {
          'type': 'page',
          'subType': 'events',
          'action': 'page-configuration',
          'component': 'portal',
          'rootOrgId': '*',
        },
      }
      this.getKeySpeakerConfig = await this.formSvc.homeFormReadData(requestData).toPromise()
    }
    return of(this.getKeySpeakerConfig).toPromise()
  }

  getContentData(contentId: string): Observable<any> {
    return this.callApi('contentRead', { contentId }, url => this.http.get<any>(url))
  }

  /** Disabled, it resolves like a failed read ({ data: null }), so the linked course section still renders */
  getCourseEnrollData(userId: string, request: any): Observable<{ data: any; error: any }> {
    return this.callApi('courseEnrollDetails', { userId }, url => this.http.post(url, request).pipe(
      map((rData: any) => ({ data: rData?.result ?? null, error: null })),
      catchError((error: any) => of({ data: null, error })),
    ), of({ data: null, error: null }))
  }

  getUserEnrollCount(requestBody: any): Observable<any> {
    return this.callApi('enrollCount', {}, url => this.http.post<any>(url, requestBody))
  }

  /** Same API as WidgetContentService.downloadCertV2 unless the role's form points `certificateDownload` elsewhere */
  downloadCertificate(payload: any): Observable<any> {
    return this.callApi('certificateDownload', {}, url => this.http.post<any>(url, payload))
  }


  getRateToFire(resourceType: string, pageConfigData: any) {
    const fireUpdateConfig = pageConfigData?.fireUpdateConfig || {}
    return fireUpdateConfig[resourceType] || pageConfigData?.fireUpdate || 180
  }
}
