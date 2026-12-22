import { NO_ERRORS_SCHEMA } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog'
import { MultilingualTranslationsService } from '@sunbird-cb/utils-v2'
import { autoMock } from 'src/testing/auto-mock'
import { TranslateModule } from '@ngx-translate/core'

import { AttendanceHelperComponent } from './attendance-helper.component'

describe('AttendanceHelperComponent', () => {
  let component: AttendanceHelperComponent
  let fixture: ComponentFixture<AttendanceHelperComponent>

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [AttendanceHelperComponent],
      providers: [
        { provide: MultilingualTranslationsService, useValue: autoMock() },
        { provide: MatDialogRef, useValue: autoMock() },
        { provide: MAT_DIALOG_DATA, useValue: autoMock() },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
    // the template is stubbed out and change detection is not run, so this only
    // verifies that the component can be constructed with its dependencies
    .overrideTemplate(AttendanceHelperComponent, '')
    .compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(AttendanceHelperComponent)
    component = fixture.componentInstance
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })
})

describe('AttendanceHelperComponent template', () => {
  let fixture: ComponentFixture<AttendanceHelperComponent>

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [AttendanceHelperComponent],
      imports: [TranslateModule.forRoot()],
      providers: [
        { provide: MultilingualTranslationsService, useValue: { translateLabelWithoutspace: (label: string) => label } },
        { provide: MatDialogRef, useValue: autoMock() },
        { provide: MAT_DIALOG_DATA, useValue: { helperConfig: { title: 'Follow these 4 simple steps', steps: [] } } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(AttendanceHelperComponent)
    fixture.detectChanges()
  })

  it('shows the mobile attendance hint under the title', () => {
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelector('.helper-title')!.textContent).toContain('Follow these 4 simple steps')
    const subtitle = el.querySelector('.helper-title + .helper-subtitle')
    expect(subtitle).toBeTruthy()
    expect(subtitle!.textContent).toContain('attendancecard.afterBatchStarts')
    expect(subtitle!.querySelector('mat-icon')!.textContent).toContain('smartphone')
  })
})
