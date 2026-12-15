jest.mock('@ws/app', () => ({
  UserProfileService: class { },
  DialogBoxComponent: class { },
}), { virtual: true })

import { DOCUMENT } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute, Router } from '@angular/router'
import { MatDialog } from '@angular/material/dialog'
import { MatSnackBar } from '@angular/material/snack-bar'
import { TranslateService } from '@ngx-translate/core'
import { ReCaptchaV3Service } from 'ng-recaptcha'
import { of, Subject } from 'rxjs'
import {
  ConfigurationsService,
  EventService,
  LoggerService,
  MultilingualTranslationsService,
  TelemetryService,
} from '@sunbird-cb/utils-v2'
import { UserProfileService } from '@ws/app'
import { autoMock } from 'src/testing/auto-mock'
import { SignupService } from './signup.service'
import { ZohoSupportService } from '../../../services/zoho-support.service'
import { PublicSignupComponent } from './public-signup.component'

describe('PublicSignupComponent', () => {
  let component: PublicSignupComponent
  let signupSvc: any

  beforeEach(() => {
    signupSvc = autoMock()
    signupSvc.updateSignupDataObservable = of({})

    TestBed.configureTestingModule({
      providers: [
        PublicSignupComponent,
        { provide: SignupService, useValue: signupSvc },
        { provide: UserProfileService, useValue: autoMock() },
        { provide: LoggerService, useValue: autoMock() },
        { provide: ConfigurationsService, useValue: autoMock() },
        { provide: MatSnackBar, useValue: autoMock() },
        { provide: MatDialog, useValue: autoMock() },
        { provide: ActivatedRoute, useValue: autoMock() },
        { provide: ReCaptchaV3Service, useValue: autoMock() },
        { provide: Router, useValue: { navigate: jest.fn() } },
        { provide: DOCUMENT, useValue: document },
        { provide: TranslateService, useValue: { setDefaultLang: jest.fn(), use: jest.fn() } },
        { provide: MultilingualTranslationsService, useValue: autoMock() },
        { provide: ZohoSupportService, useValue: autoMock() },
        { provide: EventService, useValue: autoMock() },
        { provide: TelemetryService, useValue: autoMock() },
      ],
    })
    component = TestBed.inject(PublicSignupComponent)
  })

  describe('navigateTo', () => {
    const router = () => TestBed.inject(Router) as any

    it('passes the typed search text as the organisation name when no org was selected', () => {
      component.registrationFormStepOne.get('searchOrganisation')!.setValue('Acme Corp')
      component.registrationFormStepOne.get('organisation')!.setValue('')

      component.navigateTo('Organisation')

      expect(router().navigate).toHaveBeenCalledWith(
        ['/public/request'],
        expect.objectContaining({
          queryParams: { type: 'Organisation' },
          state: expect.objectContaining({
            userform: expect.objectContaining({ organisation: 'Acme Corp' }),
          }),
        }),
      )
    })

    it('resolves the selected organisation id to its name, not the id itself', () => {
      component.masterData.organisation = [{ identifier: 'org-123', orgName: 'Acme Corp' }]
      component.registrationFormStepOne.get('searchOrganisation')!.setValue('')
      component.registrationFormStepOne.get('organisation')!.setValue('org-123')

      component.navigateTo('Organisation')

      const state = router().navigate.mock.calls[0][1].state
      expect(state.userform.organisation).toBe('Acme Corp')
    })

    it('falls back to an empty string when the organisation cannot be resolved', () => {
      component.masterData.organisation = []
      component.registrationFormStepOne.get('searchOrganisation')!.setValue('')
      component.registrationFormStepOne.get('organisation')!.setValue('org-unknown')

      component.navigateTo('Organisation')

      const state = router().navigate.mock.calls[0][1].state
      expect(state.userform.organisation).toBe('')
    })

    it('leaves other request types untouched', () => {
      component.registrationFormStepOne.get('position')!.setValue('Manager')

      component.navigateTo('Position')

      const state = router().navigate.mock.calls[0][1].state
      expect(state.userform.position).toBe('Manager')
    })
  })
  describe('organisation dropdown', () => {
    const form = () => component.registrationFormStepOne
    const orgNames = () => component.masterData.organisation.map((org: any) => org.orgName)
    const bankingOrgs = [
      { identifier: 'b1', orgName: 'Bank of India' },
      { identifier: 'b2', orgName: 'Dena bank' },
      { identifier: 'b3', orgName: 'Tel Bank new' },
    ]
    let requests: { body: any, response: Subject<any> }[]

    // the department list goes through the same service method; org requests use hierarchyRequestType 'All'
    const orgRequests = () => requests.filter(req => req.body.request.filters.hierarchyRequestType === 'All')
    const lastOrgRequest = () => orgRequests()[orgRequests().length - 1]
    const respond = (req: { response: Subject<any> }, content: any[], count = content.length) => {
      req.response.next({ result: { response: { count, content } } })
      req.response.complete()
    }
    const selectMinistry = (id: string) => {
      form().controls.type.setValue('ministry')
      form().controls.ministry.setValue(id)
      component.onMinistryChange({ value: id })
    }
    const selectStateAndDepartment = (state: string, department: string) => {
      form().controls.state.setValue(state)
      component.onStateChanged({ value: state })
      form().controls.department.setValue(department)
      component.onDepartmentChange({ value: department })
    }

    beforeEach(() => {
      requests = []
      signupSvc.getStateOrMinistyForRegistration = jest.fn((body: any) => {
        const response = new Subject<any>()
        requests.push({ body, response })
        return response
      })
      component.masterData = { ministryBackup: [], stateBackup: [], departmentBackup: [] }
      component.resetOrganisationBackup()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('does not keep organisations of a previous ministry when switching to a state department', () => {
      selectMinistry('banking')
      respond(lastOrgRequest(), bankingOrgs)
      expect(orgNames()).toEqual(['N/A', 'Bank of India', 'Dena bank', 'Tel Bank new'])

      form().controls.type.setValue('state')
      component.onTypeChange({ value: 'state' })
      expect(orgNames()).toEqual(['N/A'])

      selectStateAndDepartment('up', 'dept-1')
      respond(lastOrgRequest(), [{ identifier: 'up-org', orgName: 'UP Org' }])
      expect(orgNames()).toEqual(['N/A', 'UP Org'])
      expect(lastOrgRequest().body.request.filters).toEqual(
        expect.objectContaining({ levelZeroOrgId: 'up', levelOneOrgId: 'dept-1' }))
    })

    it('replaces the list when the dropdown is reopened for the same ministry', () => {
      selectMinistry('banking')
      respond(lastOrgRequest(), bankingOrgs)

      component.setupScrollListenerForOrganisation(true)
      respond(lastOrgRequest(), bankingOrgs)

      expect(orgNames()).toEqual(['N/A', 'Bank of India', 'Dena bank', 'Tel Bank new'])
      component.setupScrollListenerForOrganisation(false)
    })

    it('shows only N/A and calls no api when no department is selected for a state', () => {
      form().controls.type.setValue('state')
      form().controls.state.setValue('up')
      component.onStateChanged({ value: 'up' })

      component.getOrganisationData(undefined, 0)

      expect(orgRequests().length).toBe(0)
      expect(orgNames()).toEqual(['N/A'])
      expect(component.isLoadingMoreOrganisations).toBe(false)
    })

    it('shows only N/A and calls no api when no ministry is selected', () => {
      form().controls.type.setValue('ministry')

      component.getOrganisationData(undefined, 0)

      expect(orgRequests().length).toBe(0)
      expect(orgNames()).toEqual(['N/A'])
    })

    it('ignores a late response for a previous ministry', () => {
      selectMinistry('ministry-1')
      const staleRequest = lastOrgRequest()
      selectMinistry('ministry-2')
      const latestRequest = lastOrgRequest()

      respond(staleRequest, [{ identifier: 'old', orgName: 'Old Org' }])
      expect(orgNames()).toEqual(['N/A'])
      expect(component.isLoadingMoreOrganisations).toBe(true)

      respond(latestRequest, [{ identifier: 'new', orgName: 'New Org' }])
      expect(orgNames()).toEqual(['N/A', 'New Org'])
      expect(component.isLoadingMoreOrganisations).toBe(false)
    })

    it('ignores a late error for a previous ministry and handles an error for the current one', () => {
      selectMinistry('ministry-1')
      const staleRequest = lastOrgRequest()
      selectMinistry('ministry-2')
      const latestRequest = lastOrgRequest()

      staleRequest.response.error(new Error('timeout'))
      expect(component.noMoreLegacyOrganisations).toBe(false)
      expect(component.isLoadingMoreOrganisations).toBe(true)

      latestRequest.response.error(new Error('timeout'))
      expect(component.noMoreLegacyOrganisations).toBe(true)
      expect(component.isLoadingMoreOrganisations).toBe(false)
    })

    it('clears the department and organisation when the state changes', () => {
      form().controls.type.setValue('state')
      selectStateAndDepartment('up', 'dept-1')
      form().controls.organisation.setValue('up-org')

      form().controls.state.setValue('uk')
      component.onStateChanged({ value: 'uk' })

      expect(form().controls.department.value).toBe('')
      expect(form().controls.organisation.value).toBe('')
      expect(orgNames()).toEqual(['N/A'])

      form().controls.department.setValue('dept-2')
      component.onDepartmentChange({ value: 'dept-2' })
      expect(lastOrgRequest().body.request.filters).toEqual(
        expect.objectContaining({ levelZeroOrgId: 'uk', levelOneOrgId: 'dept-2' }))
    })

    it('requests the next page with an increasing offset while scrolling', () => {
      const page = (start: number) => Array.from({ length: 50 }, (_, i) => ({ identifier: `o${start + i}`, orgName: `O${start + i}` }))
      const scrolledToBottom = { target: { scrollTop: 100, clientHeight: 100, scrollHeight: 200 } }
      jest.useFakeTimers()
      selectMinistry('ministry-1')
      respond(lastOrgRequest(), page(0), 160)

      // first scroll reveals the already loaded item (N/A + 50 loaded, 50 shown), without an api call
      component.onOrganisationSelectScroll(scrolledToBottom)
      jest.advanceTimersByTime(500)
      expect(orgRequests().length).toBe(1)
      expect(component.masterData.organisation.length).toBe(51)

      component.onOrganisationSelectScroll(scrolledToBottom)
      expect(lastOrgRequest().body.request.offset).toBe(50)
      respond(lastOrgRequest(), page(50), 160)
      expect(component.masterData.organisationBackup.length).toBe(101)

      component.onOrganisationSelectScroll(scrolledToBottom)
      expect(lastOrgRequest().body.request.offset).toBe(100)
    })

    it('sends the search text for a selected department', () => {
      form().controls.type.setValue('state')
      form().controls.state.setValue('up')
      form().controls.department.setValue('dept-1')

      component.performOrganisationSearch('abc')
      expect(lastOrgRequest().body.request.query).toBe('abc')
      respond(lastOrgRequest(), [{ identifier: 'abc', orgName: 'Abc Org' }])

      expect(orgNames()).toEqual(['N/A', 'Abc Org'])
      expect(component.isLoadingMoreOrganisations).toBe(false)
    })
  })
})
