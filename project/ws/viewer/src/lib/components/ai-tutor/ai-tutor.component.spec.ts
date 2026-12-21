import { NO_ERRORS_SCHEMA } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { ActivatedRoute, Router } from '@angular/router'
import { ConfigurationsService, EventService, UtilityService } from '@sunbird-cb/utils-v2'
import { MatDialog } from '@angular/material/dialog'
import { MatSnackBar } from '@angular/material/snack-bar'
import { autoMock } from 'src/testing/auto-mock'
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
})
