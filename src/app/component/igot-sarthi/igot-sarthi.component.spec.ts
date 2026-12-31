import { NO_ERRORS_SCHEMA, Renderer2 } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { MatDialog } from '@angular/material/dialog'
import { MatSnackBar as MatSnackbarNew } from '@angular/material/snack-bar'
import { Router } from '@angular/router'
import { ConfigurationsService, EventService } from '@sunbird-cb/utils-v2'
import { autoMock } from 'src/testing/auto-mock'
import { environment } from '../../../environments/environment'
import { RootService } from '../../component/root/root.service'

import { IGotSarthiComponent } from './igot-sarthi.component'

describe('AiTutorComponent', () => {
  let component: IGotSarthiComponent
  let fixture: ComponentFixture<IGotSarthiComponent>

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [IGotSarthiComponent],
      providers: [
        { provide: ConfigurationsService, useValue: autoMock() },
        { provide: EventService, useValue: autoMock() },
        { provide: Renderer2, useValue: autoMock() },
        { provide: RootService, useValue: autoMock() },
        { provide: MatDialog, useValue: autoMock() },
        { provide: MatSnackbarNew, useValue: autoMock() },
        { provide: Router, useValue: autoMock() },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
    // the template is stubbed out and change detection is not run, so this only
    // verifies that the component can be constructed with its dependencies
    .overrideTemplate(IGotSarthiComponent, '')
    .compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(IGotSarthiComponent)
    component = fixture.componentInstance
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  describe('portalHost', () => {
    const originalSitePath = environment.sitePath

    afterEach(() => {
      environment.sitePath = originalSitePath
    })

    it('should prefix the environment sitePath host with https://', () => {
      environment.sitePath = 'portal.experience.igotkarmayogi.gov.in'
      expect(component.portalHost).toBe('https://portal.experience.igotkarmayogi.gov.in')
    })

    it('should not double the scheme or keep a trailing slash when sitePath has them', () => {
      environment.sitePath = 'http://portal.experience.igotkarmayogi.gov.in/'
      expect(component.portalHost).toBe('https://portal.experience.igotkarmayogi.gov.in')
    })

    it('should use this portal\'s origin when sitePath is empty', () => {
      environment.sitePath = ''
      expect(component.portalHost).toBe(window.location.origin)
    })

    it('should use this portal\'s origin when sitePath is not set', () => {
      environment.sitePath = null
      expect(component.portalHost).toBe(window.location.origin)
    })
  })

  describe('links', () => {
    const host = 'https://portal.experience.igotkarmayogi.gov.in'
    const originalSitePath = environment.sitePath
    let openSpy: jest.SpyInstance

    beforeEach(() => {
      environment.sitePath = 'portal.experience.igotkarmayogi.gov.in'
      openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
    })

    afterEach(() => {
      environment.sitePath = originalSitePath
      openSpy.mockRestore()
    })

    it('redirectToToc should open the TOC on the current portal', () => {
      component.redirectToToc({ identifier: 'do_1', contentType: 'Course' })
      expect(openSpy).toHaveBeenCalledWith(`${host}/app/toc/do_1/overview`, '_blank')
    })

    it('redirectToResource should open a pdf on the current portal', () => {
      component.redirectToResource({ identifier: 'do_2', mimeType: 'application/pdf', pageNumber: 3 })
      expect(openSpy.mock.calls[0][0]).toBe(
        `${host}/app/amrit-gyaan-kosh/player/pdf/do_2?primaryCategory=Learning Resource&from=globalSearch&playerPreview=true&pn=3`)
    })

    it('redirectToResource should open a video with its time range on the current portal', () => {
      component.redirectToResource({ identifier: 'do_3', mimeType: 'video/mp4', contentStart: 10, contentEnd: 20 })
      expect(openSpy.mock.calls[0][0]).toBe(
        `${host}/app/amrit-gyaan-kosh/player/video/do_3?primaryCategory=Learning Resource&from=globalSearch&playerPreview=true&st=10&et=20`)
    })

    describe('copyPath', () => {
      let copied: string

      beforeEach(() => {
        jest.useFakeTimers()
        copied = ''
        ;(document as any).execCommand = jest.fn(() => {
          copied = (document.activeElement as HTMLTextAreaElement).value
          return true
        })
      })

      afterEach(() => {
        jest.useRealTimers()
      })

      it('should copy the TOC link of the current portal for a course', () => {
        component.copyPath({ identifier: 'do_1', contentType: 'Course' }, 0)
        expect(copied).toBe(`${host}/app/toc/do_1/overview`)
      })

      it('should copy the player link of the current portal for a resource', () => {
        component.copyPath({ identifier: 'do_4', contentType: 'Resource', mimeType: 'video/mp4', contentStart: 0, contentEnd: 0 }, 1)
        expect(copied).toBe(
          `${host}/app/amrit-gyaan-kosh/player/video/do_4?primaryCategory=Learning Resource&from=globalSearch&playerPreview=true`)
        expect(component.copiedIndex).toBe(1)
      })
    })
  })
})
