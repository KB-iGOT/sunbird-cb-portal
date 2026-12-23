import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { DomainConfService } from '@sunbird-cb/utils-v2'
import { DomainHomeGuard } from './domain-home.guard'

@Component({ template: '', standalone: true })
class BlankComponent { }

const IIIDEM_HOME = '/page/custom-home/iiidem'

describe('DomainHomeGuard', () => {
  // the real DomainConfService, resolving the domain from the hostname against the shared config
  const setup = (hostname: string, instanceConfig: any = {
    domainList: {
      'iiidem-portal': { redirectPath: IIIDEM_HOME },
      'mnre-portal': { redirectPath: '/page/home' },
    },
  }): Router => {
    const domainSvc: any = new (DomainConfService as any)({ instanceConfig }, {})
    domainSvc.currentHostname = hostname
    TestBed.configureTestingModule({
      providers: [
        { provide: DomainConfService, useValue: domainSvc },
        provideRouter([
          { path: 'home', redirectTo: 'page/home', pathMatch: 'full' },
          { path: 'page/home', component: BlankComponent, canActivate: [DomainHomeGuard] },
          { path: 'page/custom-home/:id', component: BlankComponent },
          { path: 'app/person-profile/me', component: BlankComponent },
        ]),
      ],
    })
    return TestBed.inject(Router)
  }

  describe('iiidem', () => {
    let router: Router
    beforeEach(() => router = setup('iiidem-portal.igotkarmayogi.gov.in'))

    it('should open the custom home from a Home link', async () => {
      await router.navigateByUrl('/app/person-profile/me')
      await router.navigate(['/page/home'])
      expect(router.url).toBe(IIIDEM_HOME)
    })

    it('should open the custom home from the /home alias', async () => {
      await router.navigateByUrl('/home')
      expect(router.url).toBe(IIIDEM_HOME)
    })

    it('should keep query params and fragment', async () => {
      await router.navigateByUrl('/page/home?key=a&tab=1#top')
      expect(router.url).toBe(`${IIIDEM_HOME}?key=a&tab=1#top`)
    })

    it('should stay on the custom home when Home is clicked there', async () => {
      await router.navigateByUrl(IIIDEM_HOME)
      await router.navigateByUrl('/page/home')
      expect(router.url).toBe(IIIDEM_HOME)
    })
  })

  it.each([
    ['another tenant', 'mnre-portal.igotkarmayogi.gov.in'],
    ['the main portal', 'portal.igotkarmayogi.gov.in'],
    ['a tenant with no config', 'unknown-portal.igotkarmayogi.gov.in'],
    ['an empty hostname', ''],
  ])('should stay on /page/home for %s', async (_name, hostname) => {
    const router = setup(hostname)
    await router.navigateByUrl('/page/home?key=a')
    expect(router.url).toBe('/page/home?key=a')
  })

  it.each([null, undefined, '', 42])('should stay on /page/home when the redirect path is %p', async value => {
    const router = setup('iiidem-portal.igotkarmayogi.gov.in')
    jest.spyOn(TestBed.inject(DomainConfService), 'getDomainRedirectPath').mockReturnValue(value as any)
    await router.navigateByUrl('/page/home')
    expect(router.url).toBe('/page/home')
  })

  it('should stay on /page/home when the domain config is unavailable', async () => {
    const router = setup('iiidem-portal.igotkarmayogi.gov.in', null)
    await router.navigateByUrl('/page/home')
    expect(router.url).toBe('/page/home')
  })
})
