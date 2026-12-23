import { Location } from '@angular/common'
import { DestroyRef, inject } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { DomainConfService } from '@sunbird-cb/utils-v2'
import { Subject } from 'rxjs'

import { ExtCourseViewComponent, toIframeUrl } from './ext-course-view.component'

jest.mock('@angular/core', () => ({
  ...jest.requireActual('@angular/core'),
  inject: jest.fn(),
}))

jest.mock('@sunbird-cb/toc', () => ({
  AppTocIframePageComponent: class AppTocIframePageComponent { },
}))

jest.mock('@sunbird-cb/utils-v2', () => ({
  DomainConfService: class DomainConfService { },
}))

describe('ExtCourseViewComponent', () => {
  let component: ExtCourseViewComponent
  let mockRoute: any
  let mockDomainConfSvc: any
  let mockDestroyRef: any
  let mockRouter: any
  let mockLocation: any
  let routeData$: Subject<any>
  let destroyCallbacks: any[]
  let queryParams: { [key: string]: any }
  let openSpy: jest.SpyInstance
  const mockInject: any = inject

  beforeEach(() => {
    jest.clearAllMocks()
    // jsdom does not implement window.open; every launch url is now opened in a new tab.
    openSpy = jest.spyOn(window, 'open').mockReturnValue(null)
    routeData$ = new Subject<any>()
    destroyCallbacks = []
    queryParams = { id: 'do_123' }

    mockRoute = {
      data: routeData$.asObservable(),
      snapshot: {
        queryParamMap: {
          get: jest.fn((key: string) => (key in queryParams ? queryParams[key] : null)),
        },
      },
    }
    mockDomainConfSvc = {
      getDomainAppLogo: jest.fn().mockReturnValue('/assets/logo.png'),
    }
    mockDestroyRef = {
      destroyed: false,
      onDestroy: jest.fn((cb: any) => {
        destroyCallbacks.push(cb)
        return jest.fn()
      }),
    }

    mockRouter = { navigated: true, navigateByUrl: jest.fn() }
    mockLocation = { back: jest.fn() }

    mockInject.mockImplementation((token: any) => {
      if (token === Router) {
        return mockRouter
      }
      if (token === Location) {
        return mockLocation
      }
      if (token === ActivatedRoute) {
        return mockRoute
      }
      if (token === DomainConfService) {
        return mockDomainConfSvc
      }
      if (token === DestroyRef) {
        return mockDestroyRef
      }
      return undefined
    })

    component = new ExtCourseViewComponent()
  })

  afterEach(() => {
    openSpy.mockRestore()
  })

  it('should create with default values', () => {
    expect(component).toBeTruthy()
    expect(component.ltiLaunchUrl).toBe('')
    expect(component.appIcon).toBe('')
    expect(component.previewUrl).toBe('')
    expect(component.openInNewTab).toBe(false)
    expect(component.popupBlocked).toBe(false)
  })

  it('should set the app icon from the domain config service', () => {
    component.ngOnInit()
    expect(mockDomainConfSvc.getDomainAppLogo).toHaveBeenCalled()
    expect(component.appIcon).toBe('/assets/logo.png')
  })

  it('should fall back to an empty app icon when no logo is configured', () => {
    mockDomainConfSvc.getDomainAppLogo.mockReturnValue(undefined)
    component.ngOnInit()
    expect(component.appIcon).toBe('')
  })

  it('should set the launch url and preview url from the resolved page data', () => {
    component.ngOnInit()
    routeData$.next({ pageData: { result: { ltiLaunchUrl: 'https://lti.example.com/launch' } } })

    expect(mockRoute.snapshot.queryParamMap.get).toHaveBeenCalledWith('id')
    expect(component.previewUrl).toBe('/app/toc/ext/do_123')
    expect(component.ltiLaunchUrl).toBe('https://lti.example.com/launch')
  })

  it('should default the launch url to empty when page data is missing', () => {
    component.ngOnInit()
    routeData$.next({ pageData: null })
    expect(component.ltiLaunchUrl).toBe('')

    routeData$.next({})
    expect(component.ltiLaunchUrl).toBe('')
  })

  it('should set an empty preview url when id query param is missing', () => {
    queryParams = {}
    component.ngOnInit()
    routeData$.next({ pageData: { result: { ltiLaunchUrl: 'https://lti.example.com/launch' } } })

    expect(component.previewUrl).toBe('')
    expect(component.ltiLaunchUrl).toBe('https://lti.example.com/launch')
  })

  it('should update the view when route data changes', () => {
    component.ngOnInit()
    routeData$.next({ pageData: { result: { ltiLaunchUrl: 'url-1' } } })
    expect(component.ltiLaunchUrl).toBe('url-1')

    queryParams = { id: 'do_456' }
    routeData$.next({ pageData: { result: { ltiLaunchUrl: 'url-2' } } })
    expect(component.ltiLaunchUrl).toBe('url-2')
    expect(component.previewUrl).toBe('/app/toc/ext/do_456')
  })

  it('should fall back to redirectUrl when ltiLaunchUrl is missing', () => {
    component.ngOnInit()
    routeData$.next({
      pageData: { result: { redirectUrl: 'https://igot.myhbp.org/hmm12/content/strategic_thinking/landingpage.html' } },
    })
    expect(component.ltiLaunchUrl).toBe('https://igot.myhbp.org/hmm12/content/strategic_thinking/landingpage.html')
  })

  it('should prefer ltiLaunchUrl over redirectUrl when both are present', () => {
    component.ngOnInit()
    routeData$.next({
      pageData: { result: { ltiLaunchUrl: 'https://lti.example.com/launch', redirectUrl: 'https://other.example.com' } },
    })
    expect(component.ltiLaunchUrl).toBe('https://lti.example.com/launch')
  })

  it('should normalise redirectUrl for use in an iframe', () => {
    expect(toIframeUrl('https%3A%2F%2Figot.myhbp.org%2Fhmm12%2Flandingpage.html'))
      .toBe('https://igot.myhbp.org/hmm12/landingpage.html')
    expect(toIframeUrl('https%253A%252F%252Fa.com%252Fx')).toBe('https://a.com/x')
    expect(toIframeUrl('//igot.myhbp.org/x.html')).toBe('https://igot.myhbp.org/x.html')
    expect(toIframeUrl('igot.myhbp.org/x.html')).toBe('https://igot.myhbp.org/x.html')
    expect(toIframeUrl('http://igot.myhbp.org/x.html')).toBe('https://igot.myhbp.org/x.html')
    expect(toIframeUrl('  https://a.com/x  ')).toBe('https://a.com/x')
    expect(toIframeUrl('javascript:alert(1)')).toBe('')
    expect(toIframeUrl('')).toBe('')
    expect(toIframeUrl(undefined)).toBe('')
    expect(toIframeUrl(123)).toBe('')
  })

  describe('opening the launch url in a new tab', () => {
    const launchUrl = 'https://lti.example.com/launch?iss=x&lti_message_hint=%7B%22a%22:1%7D'

    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('should open the url in a new tab and go back when coming from inside the app', () => {
      const tab: any = { opener: window }
      openSpy.mockReturnValue(tab)
      component.ngOnInit()
      routeData$.next({ pageData: { result: { ltiLaunchUrl: launchUrl } } })

      expect(component.openInNewTab).toBe(true)
      expect(component.popupBlocked).toBe(false)
      expect(openSpy).toHaveBeenCalledWith(launchUrl, '_blank')
      expect(tab.opener).toBeNull()

      expect(mockLocation.back).not.toHaveBeenCalled()
      jest.runAllTimers()
      expect(mockLocation.back).toHaveBeenCalled()
      expect(mockRouter.navigateByUrl).not.toHaveBeenCalled()
    })

    it('should go to the course toc (replacing history) on a direct page load', () => {
      mockRouter.navigated = false
      openSpy.mockReturnValue({ opener: window })
      component.ngOnInit()
      routeData$.next({ pageData: { result: { ltiLaunchUrl: launchUrl } } })
      jest.runAllTimers()

      expect(mockLocation.back).not.toHaveBeenCalled()
      expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('/app/toc/ext/do_123', { replaceUrl: true })
    })

    it('should go home on a direct page load without an id', () => {
      mockRouter.navigated = false
      queryParams = {}
      openSpy.mockReturnValue({ opener: window })
      component.ngOnInit()
      routeData$.next({ pageData: { result: { ltiLaunchUrl: launchUrl } } })
      jest.runAllTimers()

      expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('/', { replaceUrl: true })
    })

    it('should stay on the page and show the button when the popup is blocked', () => {
      openSpy.mockReturnValue(null)
      component.ngOnInit()
      routeData$.next({ pageData: { result: { ltiLaunchUrl: launchUrl } } })
      jest.runAllTimers()

      expect(component.popupBlocked).toBe(true)
      expect(mockLocation.back).not.toHaveBeenCalled()
      expect(mockRouter.navigateByUrl).not.toHaveBeenCalled()

      // Clicking the button opens the tab and then navigates back.
      openSpy.mockReturnValue({ opener: window })
      component.openCourse()
      jest.runAllTimers()
      expect(openSpy).toHaveBeenCalledTimes(2)
      expect(mockLocation.back).toHaveBeenCalled()
    })

    it('should open any provider url in a new tab, including a normalised redirectUrl', () => {
      openSpy.mockReturnValue({ opener: window })
      component.ngOnInit()
      routeData$.next({ pageData: { result: { redirectUrl: 'http://igot.myhbp.org/x.html' } } })

      expect(component.openInNewTab).toBe(true)
      expect(openSpy).toHaveBeenCalledWith('https://igot.myhbp.org/x.html', '_blank')
    })

    it('should reset popupBlocked when new route data arrives', () => {
      component.ngOnInit()
      routeData$.next({ pageData: { result: { ltiLaunchUrl: launchUrl } } })
      expect(component.popupBlocked).toBe(true)

      openSpy.mockReturnValue({ opener: window })
      routeData$.next({ pageData: { result: { ltiLaunchUrl: 'https://other.example.com/launch' } } })
      expect(component.popupBlocked).toBe(false)
      expect(openSpy).toHaveBeenLastCalledWith('https://other.example.com/launch', '_blank')
    })
  })

  it('should not open a new tab when the resolved data has no launch url', () => {
    component.ngOnInit()
    routeData$.next({ pageData: null })
    expect(component.openInNewTab).toBe(false)

    routeData$.next({ pageData: { result: { redirectUrl: 'javascript:alert(1)' } } })
    expect(component.openInNewTab).toBe(false)
    expect(openSpy).not.toHaveBeenCalled()
  })

  it('should not open a tab when there is no launch url', () => {
    component.openCourse()
    expect(openSpy).not.toHaveBeenCalled()
  })

  it('should stop listening to route data once destroyed', () => {
    component.ngOnInit()
    expect(mockDestroyRef.onDestroy).toHaveBeenCalled()

    destroyCallbacks.forEach((cb: any) => cb())
    routeData$.next({ pageData: { result: { ltiLaunchUrl: 'after-destroy' } } })

    expect(component.ltiLaunchUrl).toBe('')
  })
})
