import { NO_ERRORS_SCHEMA } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { ActivatedRoute, Router } from '@angular/router'
import { ConfigurationsService, EventService, UtilityService } from '@sunbird-cb/utils-v2'
import { MatDialog } from '@angular/material/dialog'
import { MatSnackBar } from '@angular/material/snack-bar'
import { autoMock } from 'src/testing/auto-mock'
import { environment } from 'src/environments/environment'
import { RootService } from './../../services/root.service'
import { WebSocketService } from './socket.service'

import { AiTutorComponent } from './ai-tutor.component'

describe('AiTutorComponent', () => {
  let component: AiTutorComponent
  let fixture: ComponentFixture<AiTutorComponent>

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [AiTutorComponent],
      providers: [
        { provide: ActivatedRoute, useValue: autoMock() },
        { provide: Router, useValue: autoMock() },
        { provide: ConfigurationsService, useValue: autoMock() },
        { provide: EventService, useValue: autoMock() },
        { provide: UtilityService, useValue: autoMock() },
        { provide: MatDialog, useValue: autoMock() },
        { provide: MatSnackBar, useValue: autoMock() },
        { provide: RootService, useValue: autoMock() },
        { provide: WebSocketService, useValue: autoMock() },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
    // the template is stubbed out and change detection is not run, so this only
    // verifies that the component can be constructed with its dependencies
    .overrideTemplate(AiTutorComponent, '')
    .compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(AiTutorComponent)
    component = fixture.componentInstance
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  describe('getAiTutorHost', () => {
    const setAiTutorConfig = (iGOTAIConfig: any) => {
      (TestBed.inject(ConfigurationsService) as any).iGOTAIConfig = iGOTAIConfig
    }

    it('should default to the prod host when aiTutorUrl is not configured', () => {
      setAiTutorConfig(undefined)
      expect(component.getAiTutorHost()).toBe('learning-ai.prod.karmayogibharat.net')
    })

    it('should use the configured aiTutorUrl host', () => {
      setAiTutorConfig({ aiTutor: { aiTutorUrl: 'learning-ai.uat.karmayogibharat.net' } })
      expect(component.getAiTutorHost()).toBe('learning-ai.uat.karmayogibharat.net')
    })

    it('should drop the scheme and trailing slash so it can be prefixed with wss://', () => {
      setAiTutorConfig({ aiTutor: { aiTutorUrl: 'https://learning-ai.uat.karmayogibharat.net/' } })
      expect(component.getAiTutorHost()).toBe('learning-ai.uat.karmayogibharat.net')
    })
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
      component.selectedLearningStyle = { title: 'Socratic' }
      component.redirectToToc({ identifier: 'do_1', contentType: 'Course' })
      expect(openSpy).toHaveBeenCalledWith(`${host}/app/toc/do_1/overview`, '_blank')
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
        ;(TestBed.inject(ActivatedRoute) as any).snapshot = { queryParams: { batchId: '0142', courseName: 'Communication Skills' } }
      })

      afterEach(() => {
        jest.useRealTimers()
      })

      it('should copy the viewer link of the current portal with the current query params', () => {
        component.copyPath({ identifier: 'do_5', mimeType: 'video/mp4', contentStart: 5, contentEnd: 15 }, 2)
        expect(copied).toBe(
          `${host}/viewer/video/do_5?batchId=0142&courseName=Communication%20Skills&from=globalSearch&playerPreview=true&st=5&et=15`)
        expect(component.copiedIndex).toBe(2)
      })

      it('should copy the pdf viewer link of the current portal', () => {
        component.copyPath({ identifier: 'do_6', mimeType: 'application/pdf', pageNumber: 4 }, 0)
        expect(copied).toBe(
          `${host}/viewer/pdf/do_6?batchId=0142&courseName=Communication%20Skills&from=globalSearch&playerPreview=true&pn=4`)
      })
    })
  })
})
