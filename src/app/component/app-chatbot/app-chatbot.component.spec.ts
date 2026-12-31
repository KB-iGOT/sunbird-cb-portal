import { NO_ERRORS_SCHEMA } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { MatDialog } from '@angular/material/dialog'
import { NavigationEnd, Router } from '@angular/router'
import { ConfigurationsService, EventService } from '@sunbird-cb/utils-v2'
import { of, Subject } from 'rxjs'
import { AppChatbotComponent } from './app-chatbot.component'
import { RootService } from './../root/root.service'
import { ZohoSupportService } from '../../services/zoho-support.service'
import { CommonDataService } from '../../services/common-data.service'

// The component only imports the Zoho dialog to open it; stub it so the spec does not
// pull in the whole @ws/app library.
jest.mock('@ws/app', () => ({ DialogBoxComponent: class {} }))

describe('AppChatbotComponent', () => {
  let component: AppChatbotComponent
  let fixture: ComponentFixture<AppChatbotComponent>

  const mockConfigSvc: any = {
    userProfile: { firstName: 'Test', profileImage: '' },
    iGOTAIConfig: {},
    unMappedUser: { userId: 'user-1' },
    updatePlatformRatingObservable$: of({}),
  }
  const mockRootSvc: any = {
    openSupportAIChatbot: new Subject<boolean>(),
    iGOTAIChatHistory: [],
  }
  const mockCommonDataSvc: any = {
    isEnabledForMinistryOrState: jest.fn(() => false),
  }

  beforeEach(async () => {
    localStorage.clear()
    // jsdom does not implement scrollTo; ngAfterViewChecked calls it on the open panel.
    Element.prototype.scrollTo = jest.fn()
    await TestBed.configureTestingModule({
      declarations: [AppChatbotComponent],
      providers: [
        { provide: ConfigurationsService, useValue: mockConfigSvc },
        { provide: EventService, useValue: { dispatchChatbotEvent: jest.fn() } },
        { provide: RootService, useValue: mockRootSvc },
        { provide: ZohoSupportService, useValue: { getZohoHtml: jest.fn(() => of('')) } },
        { provide: MatDialog, useValue: { open: jest.fn() } },
        { provide: Router, useValue: { events: new Subject() } },
        { provide: CommonDataService, useValue: mockCommonDataSvc },
      ],
      // Child components, cdkDrag, clickOutside and Material elements are not under test here.
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents()

    fixture = TestBed.createComponent(AppChatbotComponent)
    component = fixture.componentInstance
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  describe('iGOTAI features enabled by forMinistryOrStateId', () => {
    const initWithConfig = (iGOTAIConfig: any, enabledForMinistryOrState: boolean) => {
      mockConfigSvc.iGOTAIConfig = iGOTAIConfig
      mockCommonDataSvc.isEnabledForMinistryOrState.mockReturnValue(enabledForMinistryOrState)
      component.rootOrgId = 'org-1'
      component.enableSupportAI = false
      component.enableIGOTAIFlag = false
      component.ngOnInit()
    }

    afterEach(() => {
      mockConfigSvc.iGOTAIConfig = {}
      mockCommonDataSvc.isEnabledForMinistryOrState.mockReturnValue(false)
    })

    it('should enable sarthi when the user ministry/state is listed', () => {
      const iGOTAI = { forMinistryOrStateId: ['ministry-1'], allDesignation: true }
      initWithConfig({ iGOTAI }, true)
      expect(mockCommonDataSvc.isEnabledForMinistryOrState).toHaveBeenCalledWith(iGOTAI)
      expect(component.enableIGOTAIFlag).toBe(true)
      expect(component.currentFilter).toBe('sarthi')
    })

    it('should enable support AI when the user ministry/state is listed', () => {
      const supportAI = { forMinistryOrStateId: ['ministry-1'] }
      initWithConfig({ supportAI }, true)
      expect(mockCommonDataSvc.isEnabledForMinistryOrState).toHaveBeenCalledWith(supportAI)
      expect(component.enableSupportAI).toBe(true)
      expect(component.currentFilter).toBe('support-ai')
    })

    it('should keep sarthi and support AI disabled when the user ministry/state is not listed', () => {
      initWithConfig({
        iGOTAI: { forMinistryOrStateId: ['other-ministry'], allDesignation: true },
        supportAI: { forMinistryOrStateId: ['other-ministry'] },
      }, false)
      expect(component.enableIGOTAIFlag).toBe(false)
      expect(component.enableSupportAI).toBe(false)
    })
  })

  it('should hide the chatbot on certificate pages only', () => {
    component.ngOnInit()
    const routerEvents = TestBed.inject(Router).events as Subject<any>
    routerEvents.next(new NavigationEnd(1, '/public/certs/123', '/public/certs/123'))
    expect(component.isHubEnable).toBe(false)
    routerEvents.next(new NavigationEnd(2, '/page/home', '/page/home'))
    expect(component.isHubEnable).toBe(true)
  })

  it('should keep support AI disabled by default', () => {
    expect(component.enableSupportAI).toBe(false)
  })

  describe('iGOTAI config without rootOrgId', () => {
    beforeEach(() => {
      mockCommonDataSvc.isEnabledForMinistryOrState.mockClear()
    })

    it('should not apply iGOTAI config on init when rootOrgId is missing', () => {
      mockConfigSvc.iGOTAIConfig = { supportAI: { all: true }, iGOTAI: { all: true, allDesignation: true } }
      component.rootOrgId = undefined
      component.ngOnInit()
      expect(component.enableSupportAI).toBe(false)
      expect(component.enableIGOTAIFlag).toBe(false)
      expect(component.faqChatBotDisable).toBe(true)
      expect(mockCommonDataSvc.isEnabledForMinistryOrState).not.toHaveBeenCalled()
      mockConfigSvc.iGOTAIConfig = {}
    })

    it('should not apply iGOTAI config on changes when rootOrgId is missing', () => {
      component.rootOrgId = undefined
      component.currentFilter = 'issue'
      component.ngOnChanges()
      expect(component.currentFilter).toBe('issue')
      expect(mockCommonDataSvc.isEnabledForMinistryOrState).not.toHaveBeenCalled()
    })
  })

  describe('iGOTAI config with rootOrgId', () => {
    const applyConfig = (iGOTAIConfig: any, hook: 'ngOnInit' | 'ngOnChanges' = 'ngOnInit') => {
      mockConfigSvc.iGOTAIConfig = iGOTAIConfig
      component.rootOrgId = 'org-1'
      component[hook]()
    }

    afterEach(() => {
      mockConfigSvc.iGOTAIConfig = {}
      mockConfigSvc.userProfile = { firstName: 'Test', profileImage: '' }
      mockCommonDataSvc.isEnabledForMinistryOrState.mockReturnValue(false)
    })

    it('should not throw and enable only FAQs when iGOTAIConfig is not loaded', () => {
      expect(() => applyConfig(undefined)).not.toThrow()
      expect(component.enableIssuesTab).toBe(false)
      expect(component.enableInformationTab).toBe(false)
      expect(component.enableSupportAI).toBe(false)
      expect(component.enableIGOTAIFlag).toBe(false)
      expect(component.faqChatBotDisable).toBe(false)
      expect(component.currentFilter).toBe('information')
    })

    it('should enable the issues tab for all orgs', () => {
      applyConfig({ issuesTab: { all: true } })
      expect(component.enableIssuesTab).toBe(true)
      expect(component.currentFilter).toBe('issue')
    })

    it('should enable the issues tab when forOrg holds the root org', () => {
      applyConfig({ issuesTab: { forOrg: ['org-1'] } })
      expect(component.enableIssuesTab).toBe(true)
    })

    it('should keep the issues tab disabled when forOrg does not hold the root org', () => {
      applyConfig({ issuesTab: { forOrg: ['org-2'] } })
      expect(component.enableIssuesTab).toBe(false)
    })

    it('should prefer the information tab over the issues tab when both are enabled', () => {
      applyConfig({ issuesTab: { all: true }, informationTab: { forOrg: ['org-1'] } })
      expect(component.enableIssuesTab).toBe(true)
      expect(component.enableInformationTab).toBe(true)
      expect(component.currentFilter).toBe('information')
    })

    it('should enable support AI for all and disable the FAQ chatbot', () => {
      applyConfig({ informationTab: { all: true }, supportAI: { all: true } })
      expect(component.enableSupportAI).toBe(true)
      expect(component.currentFilter).toBe('support-ai')
      expect(component.faqChatBotDisable).toBe(true)
    })

    it('should enable sarthi for all when the user designation is listed', () => {
      mockConfigSvc.userProfile = { professionalDetails: [{ designation: ' Section Officer ' }] }
      applyConfig({ supportAI: { all: true }, iGOTAI: { all: true, forDesignation: ['Section Officer'] } })
      expect(component.userDesignation).toBe('Section Officer')
      expect(component.enableIGOTAIFlag).toBe(true)
      expect(component.currentFilter).toBe('sarthi')
    })

    it('should keep sarthi disabled when the user designation is not listed', () => {
      mockConfigSvc.userProfile = { professionalDetails: [{ designation: 'Clerk' }] }
      applyConfig({ iGOTAI: { all: true, forDesignation: ['Section Officer'] } })
      expect(component.enableIGOTAIFlag).toBe(false)
    })

    it('should apply the config from ngOnChanges', () => {
      applyConfig({ issuesTab: { all: true }, supportAI: { all: true } }, 'ngOnChanges')
      expect(component.enableIssuesTab).toBe(true)
      expect(component.enableSupportAI).toBe(true)
      expect(component.currentFilter).toBe('support-ai')
      expect(component.faqChatBotDisable).toBe(true)
    })
  })

  describe('openSupportAIChatbot', () => {
    beforeEach(() => {
      jest.spyOn(component, 'iconClick').mockImplementation(() => undefined)
    })

    afterEach(() => {
      mockConfigSvc.iGOTAIConfig = {}
    })

    it('should open the chatbot on support AI when it is configured', () => {
      component.ngOnInit()
      mockConfigSvc.iGOTAIConfig = { supportAI: { all: true } }
      mockRootSvc.openSupportAIChatbot.next(true)
      expect(component.fromTopNavHelp).toBe(true)
      expect(component.enableSupportAI).toBe(true)
      expect(component.currentFilter).toBe('support-ai')
      expect(component.iconClick).toHaveBeenCalledWith('start')
    })

    it('should open the chatbot without support AI when it is not configured', () => {
      component.ngOnInit()
      mockRootSvc.openSupportAIChatbot.next(true)
      expect(component.enableSupportAI).toBe(false)
      expect(component.iconClick).toHaveBeenCalledWith('start')
    })

    it('should reset fromTopNavHelp when closed', () => {
      component.ngOnInit()
      component.fromTopNavHelp = true
      mockRootSvc.openSupportAIChatbot.next(false)
      expect(component.fromTopNavHelp).toBe(false)
      expect(component.iconClick).not.toHaveBeenCalled()
    })
  })

  describe('chatbot panel', () => {
    const openPanel = () => {
      component.showIcon = false
      fixture.detectChanges()
      return fixture.nativeElement.querySelector('.chatbot-panel') as HTMLElement | null
    }

    it('should not render the panel while only the launcher icon is shown', () => {
      expect(fixture.nativeElement.querySelector('.chatbot-panel')).toBeNull()
    })

    // .chatbot-panel pins the panel's text colour so it does not inherit the body's
    // white text in dark mode; it must wrap the header, the message area and the footer.
    it('should wrap the header and the content area in .chatbot-panel', () => {
      const panel = openPanel()
      expect(panel).not.toBeNull()
      expect(panel!.querySelector('.chatbot-wrapper')).not.toBeNull()
      expect(panel!.querySelector('#chatbot-wrapper')).not.toBeNull()
    })

    it('should keep .chatbot-panel alongside the size class set by ngClass', () => {
      component.enableIGOTAIFlag = true
      component.maximizeChatFlag = true
      component.fullScreenChatFlag = false
      const panel = openPanel()
      expect(panel!.classList).toContain('chatbot-panel')
      expect(panel!.classList).toContain('chatbot-with-ai')
    })

    it('should keep .chatbot-panel in full screen mode', () => {
      component.enableIGOTAIFlag = true
      component.fullScreenChatFlag = true
      const panel = openPanel()
      expect(panel!.classList).toContain('chatbot-panel')
      expect(panel!.classList).toContain('chatbot-with-ai-full')
    })

    it('should not render the help (?) icon in the support AI header', () => {
      component.enableSupportAI = true
      openPanel()
      component.currentFilter = 'support-ai'
      fixture.detectChanges()
      const controls = fixture.nativeElement.querySelector('.user-info-controls') as HTMLElement | null
      expect(controls).not.toBeNull()
      expect(controls!.querySelector('#help-icon')).toBeNull()
      expect(controls!.querySelector('img[src*="help_icon"]')).toBeNull()
    })
  })
})
