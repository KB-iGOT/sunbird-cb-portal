import { HttpClient } from '@angular/common/http'
import { TestBed } from '@angular/core/testing'
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router'
import { Observable, of, throwError } from 'rxjs'

jest.mock('@sunbird-cb/consumption', () => ({
  FormConfigService: class FormConfigService { },
  CommonMethodsService: class CommonMethodsService { },
}))
jest.mock('@sunbird-cb/utils-v2', () => ({ ConfigurationsService: class ConfigurationsService { } }))
jest.mock('../../../routes/services/form-ext.service', () => ({ FormExtService: class FormExtService { } }))

import { CommonMethodsService, FormConfigService } from '@sunbird-cb/consumption'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'
import { FormExtService } from '../../../routes/services/form-ext.service'
import { EventsConfigService } from './events-config.service'
import { eventsFormResolver } from './events-form.resolver'

describe('EventsConfigService', () => {
  let service: EventsConfigService
  let http: { get: jest.Mock }
  let configSvc: any
  let formConfigSvc: { getForm: jest.Mock }
  let formSvc: { formReadData: jest.Mock }

  const formResponse = (data: unknown) => of({ result: { form: { data } } })

  beforeEach(() => {
    http = { get: jest.fn().mockReturnValue(of({ bundled: true })) }
    configSvc = { userProfile: { userId: 'u1' }, unMappedUser: {}, sitePath: '/site', globalConfig: {} }
    formConfigSvc = { getForm: jest.fn() }
    formSvc = { formReadData: jest.fn().mockReturnValue(formResponse({ legacy: true })) }
    TestBed.configureTestingModule({
      providers: [
        { provide: HttpClient, useValue: http },
        { provide: ConfigurationsService, useValue: configSvc },
        { provide: FormConfigService, useValue: formConfigSvc },
        { provide: FormExtService, useValue: formSvc },
        // same rules as the library's CommonMethodsService.getEnabledUrl
        { provide: CommonMethodsService, useValue: { getEnabledUrl: ({ apiConfig, urlConfigPath, defaultUrl }: any) => {
          if (!apiConfig || !urlConfigPath) { return defaultUrl }
          const entry = apiConfig[urlConfigPath]
          return entry && entry.enabled ? entry.url || defaultUrl : ''
        } } },
      ],
    })
    service = TestBed.inject(EventsConfigService)
  })

  it('uses the default API URLs when the form has no apiConfig', done => {
    formConfigSvc.getForm.mockReturnValue(formResponse({}))
    service.load('hub').subscribe(() => {
      expect(formConfigSvc.getForm).toHaveBeenCalledWith({}, 'portal', 'events', 1)
      expect(service.apiUrl('eventRead', { eventId: 'e1' })).toBe('/apis/proxies/v8/event/v4/read/e1')
      expect(service.isApiEnabled('enrollSummary')).toBe(true)
      done()
    })
  })

  it('reads each API from apiConfig: enabled with its url, else disabled', done => {
    formConfigSvc.getForm.mockReturnValue(formResponse({ apiConfig: {
      myEvents: { enabled: true, url: '/custom/events/<userId>' },
      eventSearch: { enabled: true },
      enrollSummary: { enabled: false },
    } }))
    service.load('hub').subscribe(() => {
      expect(service.apiUrl('myEvents', { userId: 'u1' })).toBe('/custom/events/u1')
      expect(service.hasApiOverride('myEvents')).toBe(true)
      expect(service.apiUrl('eventSearch')).toBe('/apis/proxies/v8/sunbirdigot/search')
      expect(service.hasApiOverride('eventSearch')).toBe(false)
      expect(service.apiUrl('enrollSummary')).toBe('')
      expect(service.isApiEnabled('enrollSummary')).toBe(false)
      // like the library: an API missing from a form's apiConfig is not called
      expect(service.isApiEnabled('trendingEvents')).toBe(false)
      done()
    })
  })

  it('uses formClientVersion of the global config', () => {
    configSvc.globalConfig = { formClientVersion: { events: 2 } }
    formConfigSvc.getForm.mockReturnValue(formResponse({}))
    service.loadHub().subscribe()
    expect(formConfigSvc.getForm).toHaveBeenCalledWith({}, 'portal', 'events', 2)
  })

  it('falls back to the legacy form, then to the bundled json', done => {
    formConfigSvc.getForm.mockReturnValue(throwError(() => new Error('no form')))
    service.loadHub().subscribe(data => {
      expect(data).toEqual({ legacy: true })
      service.clear()
      formSvc.formReadData.mockReturnValue(throwError(() => new Error('down')))
      service.loadHub().subscribe(bundled => {
        expect(http.get).toHaveBeenCalledWith('/site/feature/event.json')
        expect(bundled).toEqual({ bundled: true })
        done()
      })
    })
  })

  it('falls back to the events form when there is no eventToc form', done => {
    formConfigSvc.getForm.mockImplementation((_u: unknown, _p: string, subType: string) =>
      subType === 'events' ? formResponse({ eventToc: { agenda: { enabled: false } } }) : throwError(() => new Error('none')))
    service.load('toc').subscribe(toc => {
      expect(toc).toEqual({ eventToc: { agenda: { enabled: false } } })
      expect(service.isEnabled('toc', 'eventToc.agenda')).toBe(false)
      done()
    })
  })

  it('prefers the eventToc form for TOC flags and API URLs', done => {
    formConfigSvc.getForm.mockImplementation((_u: unknown, _p: string, subType: string) =>
      subType === 'events'
        ? formResponse({ apiConfig: { eventRead: { enabled: true, url: '/hub/<eventId>' } } })
        : formResponse({ apiConfig: { eventRead: { enabled: true, url: '/toc/<eventId>' } }, eventToc: { competencies: { enabled: false } } }))
    service.load('toc').subscribe(() => {
      expect(service.apiUrl('eventRead', { eventId: 'e1' })).toBe('/toc/e1')
      expect(service.isEnabled('toc', 'eventToc.competencies')).toBe(false)
      expect(service.isEnabled('hub', 'eventToc.competencies')).toBe(true)
      done()
    })
  })

  it('caches the forms per user', () => {
    formConfigSvc.getForm.mockReturnValue(formResponse({ eventSearch: { baseFilters: { resourceType: ['Webinar'] } } }))
    service.loadHub().subscribe()
    service.loadHub().subscribe()
    expect(formConfigSvc.getForm).toHaveBeenCalledTimes(1)
    expect(service.baseFilters).toEqual({ resourceType: ['Webinar'] })
    configSvc.userProfile.userId = 'u2'
    service.loadHub().subscribe()
    expect(formConfigSvc.getForm).toHaveBeenCalledTimes(2)
  })

  describe('eventsFormResolver', () => {
    const resolve = (data: object) => TestBed.runInInjectionContext(() =>
      eventsFormResolver({ data } as unknown as ActivatedRouteSnapshot, {} as RouterStateSnapshot)) as Observable<any>

    it('resolves the scope of the route as { data, error }', done => {
      const load = jest.spyOn(service, 'load').mockReturnValue(of({ x: 1 }))
      resolve({ eventsFormScope: 'toc' }).subscribe(res => {
        expect(load).toHaveBeenCalledWith('toc')
        expect(res).toEqual({ data: { x: 1 }, error: null })
        done()
      })
    })

    it('resolves the error instead of blocking navigation', done => {
      const load = jest.spyOn(service, 'load').mockReturnValue(throwError(() => 'boom'))
      resolve({}).subscribe(res => {
        expect(load).toHaveBeenCalledWith('hub')
        expect(res).toEqual({ data: null, error: 'boom' })
        done()
      })
    })
  })
})
