import { ROUTES, Routes } from '@angular/router'
import { createNgModule, Injector } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { DomainHomeGuard } from '../guards/domain-home.guard'
import { GeneralGuard } from '../guards/general.guard'
import { RoutePageModule } from './route-page.module'

describe('RoutePageModule', () => {
  let routes: Routes
  beforeEach(() => {
    const moduleRef = createNgModule(RoutePageModule, TestBed.inject(Injector))
    routes = ([] as Routes).concat(...(moduleRef.injector.get(ROUTES) as Routes[]))
  })

  it('should pick the home of the domain on /page/home only', () => {
    const guarded = routes.filter(route => (route.canActivate || []).includes(DomainHomeGuard))
    expect(guarded.map(route => route.path)).toEqual(['home'])
  })

  it('should keep the permission guard on both home pages', () => {
    ['home', 'custom-home'].forEach(path =>
      expect(routes.find(route => route.path === path)?.canActivate).toContain(GeneralGuard))
  })
})
