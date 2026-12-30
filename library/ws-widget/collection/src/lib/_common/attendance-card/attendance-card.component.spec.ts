import { NO_ERRORS_SCHEMA } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { MatDialog } from '@angular/material/dialog'
import { autoMock } from 'src/testing/auto-mock'
import { TranslateModule } from '@ngx-translate/core'
import { of } from 'rxjs'

import { AttendanceCardComponent } from './attendance-card.component'
import { AttendanceHelperComponent } from '../attendance-helper/attendance-helper.component'

describe('AttendanceCardComponent', () => {
  let component: AttendanceCardComponent
  let fixture: ComponentFixture<AttendanceCardComponent>

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [AttendanceCardComponent],
      providers: [
        { provide: MatDialog, useValue: autoMock() },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
    // the template is stubbed out and change detection is not run, so this only
    // verifies that the component can be constructed with its dependencies
    .overrideTemplate(AttendanceCardComponent, '')
    .compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(AttendanceCardComponent)
    component = fixture.componentInstance
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('is marked only when completionStatus is 2', () => {
    expect(component.marked).toBe(false)
    component.session = { completionStatus: 1 } as any
    expect(component.marked).toBe(false)
    component.session = { completionStatus: 2 } as any
    expect(component.marked).toBe(true)
  })
})

describe('AttendanceCardComponent template', () => {
  let fixture: ComponentFixture<AttendanceCardComponent>
  let dialog: { open: jest.Mock }
  const el = () => fixture.nativeElement as HTMLElement

  beforeEach(waitForAsync(() => {
    dialog = { open: jest.fn().mockReturnValue({ afterClosed: () => of(null) }) }
    TestBed.configureTestingModule({
      declarations: [AttendanceCardComponent],
      imports: [TranslateModule.forRoot()],
      providers: [{ provide: MatDialog, useValue: dialog }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents()
  }))

  beforeEach(() => {
    fixture = TestBed.createComponent(AttendanceCardComponent)
  })

  it('shows the QR tile and the unmarked pill, with no hint line, while attendance is not marked', () => {
    fixture.componentInstance.session = { completionStatus: 1 } as any
    fixture.detectChanges()
    expect(el().querySelector('.att-card--marked')).toBeNull()
    expect(el().querySelector('.att-icon img')!.getAttribute('src')).toBe('/assets/icons/attendance_qr.svg')
    expect(el().querySelector('.att-status')!.textContent).toContain('attendancecard.unmarked')
    expect(el().querySelector('.att-hint')).toBeNull() // the hint is in the help pop-up, so both cards are one height
  })

  it('shows the tick, the marked pill and no hint once attendance is marked', () => {
    fixture.componentInstance.session = { completionStatus: 2, lastCompletedTime: '2026-12-16T10:05:00' } as any
    fixture.detectChanges()
    expect(el().querySelector('.att-card--marked')).toBeTruthy()
    expect(el().querySelector('.att-icon img')).toBeNull()
    expect(el().querySelector('.att-icon')!.textContent).toContain('check_circle')
    expect(el().querySelector('.att-status--marked')!.textContent).toContain('attendancecard.marked')
    expect(el().querySelector('.att-hint')).toBeNull()
  })

  it('opens the help popup from the ? button', () => {
    fixture.detectChanges()
    el().querySelector<HTMLButtonElement>('.att-help')!.click()
    expect(dialog.open).toHaveBeenCalledWith(AttendanceHelperComponent, expect.objectContaining({ maxWidth: '1250px' }))
  })
})
