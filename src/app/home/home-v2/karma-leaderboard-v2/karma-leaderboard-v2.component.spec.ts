import { NO_ERRORS_SCHEMA } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { TitleCasePipe } from '@angular/common'
import { TranslateModule } from '@ngx-translate/core'
import { of } from 'rxjs'
import { ConfigurationsService, EventService, TelemetryService, UtilityService } from '@sunbird-cb/utils-v2'
import { EnrollmentSummaryStateService } from '@sunbird-cb/collection/src/lib/_services/enrollment-summary-state.service'
import { HomePageService } from '../../../services/home-page.service'
import { UserProfileService } from '../../../../../project/ws/app/src/lib/routes/user-profile/services/user-profile.service'
import { KarmaLeaderboardV2Component } from './karma-leaderboard-v2.component'

describe('KarmaLeaderboardV2Component', () => {
  let component: KarmaLeaderboardV2Component
  let summaryState: EnrollmentSummaryStateService
  let getItemSpy: jest.SpyInstance
  let configSvc: any

  const storeSummary = (karmaPoints: number, walletBalance: number) => {
    const raw = JSON.stringify({ userCourseEnrolmentInfo: { karmaPoints, walletBalance } })
    getItemSpy.mockImplementation((key: string) => (key === 'userEnrollmentCount' ? raw : null))
  }

  /** instanceConfig with a my_achievements nav section carrying the given extra fields */
  const setAchievements = (achievements: any) => {
    configSvc.instanceConfig = {
      leftNavBar: { navSections: [{ sectionKey: 'other' }, { sectionKey: 'my_achievements', ...achievements }] },
    }
  }

  beforeEach(() => {
    configSvc = { unMappedUser: { id: 'user-1', profileDetails: {} }, instanceConfig: {} }
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        { provide: HomePageService, useValue: { getLearnerLeaderboardCached: jest.fn(() => of({ result: { result: [] } })) } },
        { provide: ConfigurationsService, useValue: configSvc },
        { provide: UserProfileService, useValue: {} },
        { provide: EventService, useValue: { raiseInteractTelemetry: jest.fn() } },
        { provide: TelemetryService, useValue: { sendEmptyObjectForNextInteract: jest.fn() } },
        { provide: UtilityService, useValue: { setRouteData: jest.fn() } },
      ],
    })
    // the template tests render the card: keep only what its bindings need, and let the
    // material / avatar / router elements stay unknown instead of pulling in their modules
    TestBed.overrideComponent(KarmaLeaderboardV2Component, {
      set: { imports: [TranslateModule, TitleCasePipe], schemas: [NO_ERRORS_SCHEMA] },
    })
    summaryState = TestBed.inject(EnrollmentSummaryStateService)
    // jsdom's localStorage swallows property assignment, so spy on the prototype instead
    getItemSpy = jest.spyOn(Storage.prototype, 'getItem').mockReturnValue(null)
    component = TestBed.runInInjectionContext(() => new KarmaLeaderboardV2Component())
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('should show the karma points and coins skeleton while the summary is loading', () => {
    summaryState.start()
    component.ngOnInit()

    expect(component.summaryLoading).toBe(true)
  })

  it('should read karma points and coins once the summary lands', () => {
    summaryState.start()
    component.ngOnInit()
    storeSummary(300, 75)
    summaryState.done()

    expect(component.summaryLoading).toBe(false)
    expect(component.myKarmaPoints).toBe(300)
    expect(component.myKarmaCoins).toBe(75)
  })

  it('should re-read when the summary is fetched again later', () => {
    storeSummary(10, 1)
    component.ngOnInit()
    summaryState.start()
    expect(component.summaryLoading).toBe(true)

    storeSummary(20, 2)
    summaryState.done()
    expect(component.myKarmaPoints).toBe(20)
    expect(component.myKarmaCoins).toBe(2)
  })

  it('should fall back to 0 when nothing is stored', () => {
    component.ngOnInit()

    expect(component.myKarmaPoints).toBe(0)
    expect(component.myKarmaCoins).toBe(0)
  })

  it('should ignore a corrupt stored summary', () => {
    getItemSpy.mockImplementation((key: string) => (key === 'userEnrollmentCount' ? '{not json' : null))
    component.ngOnInit()

    expect(component.myKarmaPoints).toBe(0)
    expect(component.summaryLoading).toBe(false)
  })

  describe('karmaLeaderBoard config', () => {
    it('should be null when there is no my_achievements section', () => {
      component.ngOnInit()

      expect(component.karmaLeaderBoard).toBeNull()
    })

    it('should be null when my_achievements has no karmaLeaderBoard object', () => {
      setAchievements({ leaderboardUnavailableMessage: 'Soon' })
      component.ngOnInit()

      expect(component.karmaLeaderBoard).toBeNull()
      expect(component.leaderboardUnavailableMessage).toBe('Soon')
    })

    it('should save the karmaLeaderBoard object from my_achievements', () => {
      const karmaLeaderBoard = { disableKarmaPoints: false, disableKarmaCoins: true, disableLeaderBoard: false }
      setAchievements({ karmaLeaderBoard })
      component.ngOnInit()

      expect(component.karmaLeaderBoard).toEqual(karmaLeaderBoard)
    })

    it('should keep a partial karmaLeaderBoard object as it is', () => {
      setAchievements({ karmaLeaderBoard: { disableKarmaCoins: false } })
      component.ngOnInit()

      expect(component.karmaLeaderBoard).toEqual({ disableKarmaCoins: false })
    })
  })

  describe('section visibility in the template', () => {
    const render = () => {
      const fixture = TestBed.createComponent(KarmaLeaderboardV2Component)
      fixture.detectChanges()
      const el: HTMLElement = fixture.nativeElement
      return {
        points: el.querySelector('.klb-header--points'),
        coins: el.querySelector('.klb-header--coins'),
        // no ranked learners in the mocked response, so the leaderboard section is its empty state
        leaderboard: el.querySelector('.klb-empty'),
      }
    }

    it('should show every section when there is no karmaLeaderBoard config', () => {
      const { points, coins, leaderboard } = render()

      expect(points).toBeTruthy()
      expect(coins).toBeTruthy()
      expect(leaderboard).toBeTruthy()
    })

    it('should show every section when all flags are false', () => {
      setAchievements({ karmaLeaderBoard: { disableKarmaPoints: false, disableKarmaCoins: false, disableLeaderBoard: false } })
      const { points, coins, leaderboard } = render()

      expect(points).toBeTruthy()
      expect(coins).toBeTruthy()
      expect(leaderboard).toBeTruthy()
    })

    it('should hide every section when all flags are true', () => {
      setAchievements({ karmaLeaderBoard: { disableKarmaPoints: true, disableKarmaCoins: true, disableLeaderBoard: true } })
      const { points, coins, leaderboard } = render()

      expect(points).toBeNull()
      expect(coins).toBeNull()
      expect(leaderboard).toBeNull()
    })

    it('should hide only the karma points section when disableKarmaPoints is true', () => {
      setAchievements({ karmaLeaderBoard: { disableKarmaPoints: true } })
      const { points, coins, leaderboard } = render()

      expect(points).toBeNull()
      expect(coins).toBeTruthy()
      expect(leaderboard).toBeTruthy()
    })

    it('should hide only the karma coins section when disableKarmaCoins is true', () => {
      setAchievements({ karmaLeaderBoard: { disableKarmaCoins: true } })
      const { points, coins, leaderboard } = render()

      expect(points).toBeTruthy()
      expect(coins).toBeNull()
      expect(leaderboard).toBeTruthy()
    })

    it('should hide only the leaderboard section when disableLeaderBoard is true', () => {
      setAchievements({ karmaLeaderBoard: { disableLeaderBoard: true } })
      const { points, coins, leaderboard } = render()

      expect(points).toBeTruthy()
      expect(coins).toBeTruthy()
      expect(leaderboard).toBeNull()
    })

    it('should apply the sample config: show points and leaderboard, hide coins', () => {
      setAchievements({ karmaLeaderBoard: { disableKarmaPoints: false, disableKarmaCoins: true, disableLeaderBoard: false } })
      const { points, coins, leaderboard } = render()

      expect(points).toBeTruthy()
      expect(coins).toBeNull()
      expect(leaderboard).toBeTruthy()
    })
  })
})
