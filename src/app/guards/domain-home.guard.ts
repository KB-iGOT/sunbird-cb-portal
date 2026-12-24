import { Injectable } from '@angular/core'
import { ActivatedRouteSnapshot, Router, UrlTree } from '@angular/router'
import { DomainConfService } from '@sunbird-cb/utils-v2'

/**
 * Guards /page/home, which every Home link (templates, menu config, shared packages) opens.
 * A domain whose redirectPath is a custom home (iiidem → /page/custom-home/iiidem) is sent
 * there; all other domains, and an unknown domain, stay on /page/home.
 */
@Injectable({
  providedIn: 'root',
})
export class DomainHomeGuard {

  constructor(private domainSvc: DomainConfService, private router: Router) { }

  canActivate(next: ActivatedRouteSnapshot): boolean | UrlTree {
    const path = this.domainSvc.getDomainRedirectPath()
    // a missing or malformed redirectPath leaves the user on /page/home
    if (typeof path !== 'string' || !path.includes('page/custom-home')) {
      return true
    }
    return this.router.createUrlTree([path], { queryParams: next.queryParams, fragment: next.fragment || undefined })
  }
}
