// @ts-nocheck
import { DestroyRef } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ActivatedRoute } from '@angular/router'
import { of, throwError } from 'rxjs'

// Mock the heavy service modules before importing the component: only their classes are used, as DI tokens
jest.mock('../../services/see-all.service', () => ({ SeeAllService: class SeeAllService { } }))
jest.mock('@sunbird-cb/utils-v2', () => ({ ValueService: class ValueService { } }))
jest.mock('@sunbird-cb/consumption', () => ({ ContentDictionaryService: class ContentDictionaryService { } }))

import { ValueService } from '@sunbird-cb/utils-v2'
import { ContentDictionaryService } from '@sunbird-cb/consumption'
import { SeeAllService } from '../../services/see-all.service'
import { SeeAllExploreByThemeComponent } from './see-all-explore-by-theme.component'

const STRIP_SECTIONS = [
  { sectionKey: 'publicLeadership', header: 'Public Leadership', contentConfig: { contentIds: ['do_1', 'do_2'] } },
  { sectionKey: 'environmentAndClimate', header: 'Environment and Climate', contentConfig: { contentIds: ['do_3'] } },
  { sectionKey: 'emptyStrip', header: 'Empty Strip', contentConfig: { contentIds: [] } },
]

const EXPLORE_BY_THEME_SECTION = {
  sectionKey: 'exploreByTheme',
  header: 'Explore by Theme',
  pills: [
    { pillKey: 'leadership', pillLabel: 'Leadership', contentConfig: { contentIds: ['do_1'] } },
    { pillKey: 'climate', pillLabel: 'Climate', contentConfig: { contentIds: ['do_3'] } },
    { pillKey: 'hiddenPill', pillLabel: 'Hidden', visibilityMode: 'hidden', contentConfig: { contentIds: ['do_9'] } },
  ],
}

const CONTENT: Record<string, any> = {
  do_1: { identifier: 'do_1', name: 'Leading Teams' },
  do_2: { identifier: 'do_2', name: 'Public Ethics' },
  do_3: { identifier: 'do_3', name: 'Climate Basics' },
}

describe('SeeAllExploreByThemeComponent', () => {
  let component: SeeAllExploreByThemeComponent
  let mockSeeAllSvc: any
  let mockDictionarySvc: any

  function create(queryParams: Record<string, string>, routeData: Record<string, any> = {}) {
    const activated = {
      queryParams: of(queryParams),
      snapshot: {
        data: routeData,
        queryParamMap: { get: (name: string) => (name in queryParams ? queryParams[name] : null) },
      },
    }
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: activated },
        { provide: SeeAllService, useValue: mockSeeAllSvc },
        { provide: ContentDictionaryService, useValue: mockDictionarySvc },
        { provide: ValueService, useValue: { isLtMedium$: of(false) } },
      ],
    })
    component = TestBed.runInInjectionContext(() => new SeeAllExploreByThemeComponent())
  }

  /** runs ngOnInit and waits for the config promise and content loads to settle */
  async function init() {
    component.ngOnInit()
    await new Promise(resolve => setTimeout(resolve))
  }

  beforeEach(() => {
    TestBed.resetTestingModule()
    mockSeeAllSvc = {
      getSeeAllFormsConfigJson: jest.fn().mockResolvedValue({ homeSection: [...STRIP_SECTIONS, EXPLORE_BY_THEME_SECTION] }),
    }
    mockDictionarySvc = {
      getContent: jest.fn((id: string) => (CONTENT[id] ? of(CONTENT[id]) : throwError(() => new Error('not found')))),
    }
  })

  describe('strip route (data.mode = strip)', () => {
    it('loads the strip matched by key, with no dropdown options beyond the strip itself', async () => {
      create({ key: 'publicLeadership', pageType: 'page', pageSubType: 'home' }, { mode: 'strip' })
      await init()

      expect(component.isStripMode()).toBe(true)
      expect(mockSeeAllSvc.getSeeAllFormsConfigJson).toHaveBeenCalledWith('page', 'home', 2)
      expect(component.pageTitle()).toBe('Public Leadership')
      expect(component.breadcrumbData()[1]).toEqual({ title: 'Public Leadership' })
      expect(component.themeOptions().map(option => option.label)).toEqual(['Public Leadership'])
      expect(mockDictionarySvc.getContent).toHaveBeenCalledTimes(2)
      expect(component.visibleContent().map(content => content.identifier)).toEqual(['do_1', 'do_2'])
      expect(component.loader()).toBe(false)
    })

    it('falls back to the strip whose header matches theme when key does not match', async () => {
      create({ key: 'unknown', theme: 'environment and climate' }, { mode: 'strip' })
      await init()

      expect(component.pageTitle()).toBe('Environment and Climate')
      expect(component.visibleContent().map(content => content.identifier)).toEqual(['do_3'])
    })

    it('shows the no-data state when no strip with contentIds matches', async () => {
      create({ key: 'emptyStrip' }, { mode: 'strip' })
      await init()

      expect(component.sectionConfig()).toBeNull()
      expect(mockDictionarySvc.getContent).not.toHaveBeenCalled()
      expect(component.loader()).toBe(false)
      expect(component.exploreByThemeNoData()).toBe(true)
    })

    it('drops content ids that fail to load and tags cards with the strip section key', async () => {
      mockSeeAllSvc.getSeeAllFormsConfigJson.mockResolvedValue({
        homeSection: [{ sectionKey: 'specialThemes', header: 'Special Themes', contentConfig: { contentIds: ['do_1', 'do_missing'] } }],
      })
      create({ key: 'specialThemes' }, { mode: 'strip' })
      await init()

      expect(component.visibleContent().map(content => content.identifier)).toEqual(['do_1'])
      expect(component.contentDataList()[0].widgetData.context.pageSection).toBe('specialThemes')
      expect(component.contentDataList()[0].content.title).toBe('Leading Teams')
    })
  })

  describe('explore-by-theme route (pills)', () => {
    it('is not in strip mode and builds All Themes plus the visible pills', async () => {
      create({ key: 'exploreByTheme', theme: 'Climate' })
      await init()

      expect(component.isStripMode()).toBe(false)
      expect(component.pageTitle()).toBe('Explore by Theme')
      expect(component.themeOptions().map(option => option.label)).toEqual(['All Themes', 'Leadership', 'Climate'])
      expect(component.themeSelected()).toBe('Climate')
      expect(component.visibleContent().map(content => content.identifier)).toEqual(['do_3'])
    })

    it('does not load strip contentIds when key names a strip section (no pills => All Themes only)', async () => {
      create({ key: 'publicLeadership' })
      await init()

      expect(component.isStripMode()).toBe(false)
      expect(component.themeOptions().map(option => option.label)).toEqual(['All Themes'])
      expect(mockDictionarySvc.getContent).not.toHaveBeenCalled()
      expect(component.loader()).toBe(false)
    })

    it('switching theme resets search and page and loads only the missing pill', async () => {
      create({ key: 'exploreByTheme', theme: 'Climate' })
      await init()
      component.searchControl.setValue('x', { emitEvent: false })
      component.currentPage.set(3)

      component.onThemeChange('All Themes')

      expect(component.searchControl.value).toBe('')
      expect(component.currentPage()).toBe(1)
      expect(mockDictionarySvc.getContent).toHaveBeenCalledTimes(2)
      expect(component.visibleContent().map(content => content.identifier).sort()).toEqual(['do_1', 'do_3'])
    })

    it('stops the loader when the form config request fails', async () => {
      mockSeeAllSvc.getSeeAllFormsConfigJson.mockRejectedValue(new Error('fail'))
      create({ key: 'exploreByTheme' })
      await init()

      expect(component.loader()).toBe(false)
    })
  })

  describe('search and pagination', () => {
    beforeEach(async () => {
      create({ key: 'publicLeadership' }, { mode: 'strip' })
      await init()
    })

    it('filters the strip content by the search term and resets to page 1', async () => {
      component.currentPage.set(2)
      component.searchControl.setValue('ethics')
      await new Promise(resolve => setTimeout(resolve, 150))

      expect(component.currentPage()).toBe(1)
      expect(component.visibleContent().map(content => content.identifier)).toEqual(['do_2'])
      expect(component.searchPlaceholder()).toBe('Search Public Leadership')
    })

    it('pages the content list', () => {
      component.onPageChange({ currentPage: 2, limit: 1 })

      expect(component.pageSize()).toBe(1)
      expect(component.contentDataList().map(item => item.content.identifier)).toEqual(['do_2'])
      expect(component.totalItemsCount()).toBe(2)
    })

    it('clears the search', () => {
      component.searchControl.setValue('ethics')
      component.clearSearchControl()

      expect(component.searchControl.value).toBe('')
    })
  })
})
