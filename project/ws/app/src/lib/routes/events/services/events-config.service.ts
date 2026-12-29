import { HttpClient } from '@angular/common/http'
import { Injectable, inject } from '@angular/core'
import { CommonMethodsService, FormConfigService } from '@sunbird-cb/consumption'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'
import { Observable, catchError, map, of, shareReplay, switchMap, tap, throwError } from 'rxjs'
import { FormExtService } from '../../../routes/services/form-ext.service'
import { IEventsApiConfig, IEventsFormData, IEventTocFormData, TEventsFormScope } from './events-config.model'
import { DEFAULT_EVENT_API_URLS, fillApiUrl, isConfigEnabled, TEventApiKey } from './events-config.utils'

/** Role based form of the events hub, view all, see all and my events pages */
export const EVENTS_FORM_SUB_TYPE = 'events'
/** Role based form of the event details (TOC) page and the event player */
export const EVENT_TOC_FORM_SUB_TYPE = 'eventToc'

/**
 * Role based configuration of the Events module. FormConfigService picks each form for the user
 * (role, org...) from the portal's form lookup, like the home and global forms.
 *
 * Fallbacks keep users without these forms on today's behaviour:
 *  - `events`: the legacy events page form (form read API), then assets `feature/event.json`
 *  - `eventToc`: the `events` form, which carried the TOC keys before
 * A flag missing from a form is on. APIs follow the library `apiConfig` rules (CommonMethodsService.getEnabledUrl):
 * without `apiConfig` every API uses its default URL; with it, an API runs only when its entry has `enabled: true`.
 */
@Injectable({
  providedIn: 'root',
})
export class EventsConfigService {
  private readonly http = inject(HttpClient)
  private readonly configSvc = inject(ConfigurationsService)
  private readonly formConfigSvc = inject(FormConfigService)
  private readonly formSvc = inject(FormExtService)
  private readonly commonMethodsSvc = inject(CommonMethodsService)

  private hubConfig: IEventsFormData | null = null
  private tocConfig: IEventTocFormData | null = null
  private hub$: Observable<IEventsFormData | null> | null = null
  private toc$: Observable<IEventTocFormData> | null = null
  /** user the forms were read for: another user (logout/login without reload) reads them again */
  private cachedFor: string | null = null

  /** `events` form data (empty until loaded) */
  get hub(): IEventsFormData {
    return this.hubConfig ?? {}
  }

  /** `eventToc` form data, else the `events` form */
  get toc(): IEventTocFormData {
    return this.tocConfig ?? this.hubConfig ?? {}
  }

  /** `eventSearch.baseFilters` of the events form */
  get baseFilters(): { [filter: string]: any } | null {
    return this.hubConfig?.eventSearch?.baseFilters ?? null
  }

  load(scope: TEventsFormScope): Observable<IEventsFormData | IEventTocFormData | null> {
    return scope === 'toc' ? this.loadToc() : this.loadHub()
  }

  loadHub(): Observable<IEventsFormData | null> {
    this.resetIfUserChanged()
    if (!this.hub$) {
      this.hub$ = this.readForm<IEventsFormData>(EVENTS_FORM_SUB_TYPE).pipe(
        catchError(() => this.readLegacyForm()),
        tap(data => this.hubConfig = data ?? null),
        shareReplay(1),
      )
    }
    return this.hub$
  }

  loadToc(): Observable<IEventTocFormData> {
    this.resetIfUserChanged()
    if (!this.toc$) {
      this.toc$ = this.loadHub().pipe(
        switchMap(() => this.readForm<IEventTocFormData>(EVENT_TOC_FORM_SUB_TYPE).pipe(catchError(() => of(null)))),
        tap(data => this.tocConfig = data ?? null),
        map(() => this.toc),
        shareReplay(1),
      )
    }
    return this.toc$
  }

  isEnabled(scope: TEventsFormScope, path: string | string[]): boolean {
    return isConfigEnabled(scope === 'toc' ? this.toc : this.hub, path)
  }

  /**
   * `apiConfig` of both forms, the `eventToc` form's entries winning; undefined when neither form has one,
   * so every API keeps its default URL
   */
  get apiConfig(): IEventsApiConfig | undefined {
    const hub = this.hubConfig?.apiConfig
    const toc = this.tocConfig?.apiConfig
    return hub || toc ? { ...hub, ...toc } : undefined
  }

  /** URL of an enabled API with its placeholders filled; '' when the form disables it */
  apiUrl(key: TEventApiKey, params: { [name: string]: unknown } = {}): string {
    const url = this.commonMethodsSvc.getEnabledUrl({
      apiConfig: this.apiConfig,
      urlConfigPath: key,
      defaultUrl: DEFAULT_EVENT_API_URLS[key],
    })
    return url ? fillApiUrl(url, params) : ''
  }

  isApiEnabled(key: TEventApiKey): boolean {
    return !!this.apiUrl(key)
  }

  /** True when the form points an enabled API at another URL than the default */
  hasApiOverride(key: TEventApiKey): boolean {
    const url = this.apiConfig?.[key]?.url?.trim()
    return this.isApiEnabled(key) && !!url && url !== DEFAULT_EVENT_API_URLS[key]
  }

  clear(): void {
    this.hubConfig = null
    this.tocConfig = null
    this.hub$ = null
    this.toc$ = null
    this.cachedFor = null
  }

  private resetIfUserChanged(): void {
    const userId = this.configSvc.userProfile?.userId ?? ''
    if (this.cachedFor !== null && this.cachedFor !== userId) {
      this.clear()
    }
    this.cachedFor = userId
  }

  /** The user's form of `subType`; errors when the lookup has none */
  private readForm<T>(subType: string): Observable<T> {
    const clientVersion = this.configSvc.globalConfig?.formClientVersion?.[subType] || 1
    return this.formConfigSvc.getForm(this.configSvc.unMappedUser, 'portal', subType, clientVersion).pipe(
      map((response: any) => response?.result?.form?.data ?? response?.result?.data),
      switchMap((data: T | undefined) => (data ? of(data) : throwError(() => new Error(`Empty ${subType} form`)))),
    )
  }

  /** The events page form read before role based forms, then the bundled feature/event.json */
  private readLegacyForm(): Observable<IEventsFormData | null> {
    const request = {
      request: {
        type: 'page',
        subType: EVENTS_FORM_SUB_TYPE,
        action: 'page-configuration',
        component: 'portal',
        rootOrgId: '*',
      },
    }
    return this.formSvc.formReadData(request).pipe(
      map((response: any) => response?.result?.form?.data ?? null),
      catchError(() => this.http.get<IEventsFormData>(`${this.configSvc.sitePath}/feature/event.json`).pipe(
        catchError(() => of(null)),
      )),
    )
  }
}
