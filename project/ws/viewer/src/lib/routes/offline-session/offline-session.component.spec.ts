import { NO_ERRORS_SCHEMA } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { WidgetContentService, ViewerUtilService } from '@sunbird-cb/toc'
import { EventService, ConfigurationsService } from '@sunbird-cb/utils-v2'
import { AccessControlService } from '@ws/author'
import { of } from 'rxjs'
import { autoMock } from 'src/testing/auto-mock'

import { OfflineSessionComponent } from './offline-session.component'

describe('OfflineSessionComponent', () => {
  let component: OfflineSessionComponent
  let fixture: ComponentFixture<OfflineSessionComponent>
  let contentSvc: any
  let route: any

  beforeEach(waitForAsync(() => {
    contentSvc = {
      fetchContentHistoryV2: jest.fn(() => of({ result: { contentList: [] } })),
      setProgramChildResumeData: jest.fn(),
      fetchCourseBatch: jest.fn(),
      setS3Cookie: jest.fn(() => of(true)),
    }
    route = {
      snapshot: {
        params: { resourceId: 'do_session_1' },
        queryParams: { collectionId: 'do_program', batchId: 'batch_1' },
        queryParamMap: { get: () => null },
      },
      data: of({}),
    }
    TestBed.configureTestingModule({
      declarations: [OfflineSessionComponent],
      providers: [
        { provide: ActivatedRoute, useValue: route },
        { provide: WidgetContentService, useValue: contentSvc },
        { provide: EventService, useValue: autoMock() },
        { provide: ViewerUtilService, useValue: { getBatchIdAndCourseId: () => ({ courseId: 'do_program', batchId: 'batch_1' }),
          getResourceContentLanguage: () => 'english' } },
        { provide: AccessControlService, useValue: autoMock() },
        { provide: ConfigurationsService, useValue: { userProfile: { userId: 'u1' } } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
    // the template is stubbed out and change detection is not run, so these exercise the
    // session lookup only
    .overrideTemplate(OfflineSessionComponent, '')
    .compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(OfflineSessionComponent)
    component = fixture.componentInstance
  })

  function resolveData() {
    return { content: { data: { identifier: 'do_session_1', artifactUrl: '', name: 'Session 1' } } }
  }

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('puts the matching batch session on the content', () => {
    const session = { sessionId: 'do_session_1', title: 'Session 1' }
    component.batchData = { batchAttributes: { sessionDetails_v2: [{ sessionId: 'other' }, session] } }
    const data = resolveData()
    component.getSessionData(data)
    expect((data.content.data as any).sessionData).toBe(session)
    expect(component.widgetResolverOfflineSessionData.widgetData.sessionUnavailable).toBeFalsy()
    expect(component.isFetchingDataComplete).toBe(true)
  })

  it('shows "This session isn\'t available" when no batch session has the id, without throwing', () => {
    contentSvc.fetchContentHistoryV2 = jest.fn(() => of({ result: { contentList: [{ contentId: 'do_session_1', status: 2 }] } }))
    component.batchData = { batchAttributes: { sessionDetails_v2: [{ sessionId: 'other' }, null] } }
    const data = resolveData()
    expect(() => component.getSessionData(data)).not.toThrow()
    expect((data.content.data as any).sessionData).toBeNull()
    expect(component.widgetResolverOfflineSessionData.widgetData.sessionUnavailable).toBe(true)
    expect(component.widgetResolverOfflineSessionData.widgetData.content).toBe(data.content.data)
    expect(contentSvc.fetchContentHistoryV2).not.toHaveBeenCalled()
    expect(component.isFetchingDataComplete).toBe(true)
  })

  it('treats a batch without sessions as unavailable too', () => {
    component.batchData = { batchAttributes: {} }
    const data = resolveData()
    expect(() => component.getSessionData(data)).not.toThrow()
    expect(component.widgetResolverOfflineSessionData.widgetData.sessionUnavailable).toBe(true)
  })
})
