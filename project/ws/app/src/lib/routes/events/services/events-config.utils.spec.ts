import { applyBaseFilters, DEFAULT_EVENT_API_URLS, fillApiUrl, isConfigEnabled, readEventPageConfig } from './events-config.utils'

describe('events-config.utils', () => {
  describe('isConfigEnabled', () => {
    const config = { off: { enabled: false }, on: { enabled: true }, menu: { enabled: true, share: { enabled: false } } }
    it('treats missing flags as enabled', () => {
      expect(isConfigEnabled(config, 'missing')).toBe(true)
      expect(isConfigEnabled(undefined, 'off')).toBe(true)
    })
    it('reads the { enabled } shape, at any depth', () => {
      expect(isConfigEnabled(config, 'off')).toBe(false)
      expect(isConfigEnabled(config, 'on')).toBe(true)
      expect(isConfigEnabled(config, ['menu', 'share'])).toBe(false)
      expect(isConfigEnabled(config, 'menu.share')).toBe(false)
      expect(isConfigEnabled(config, 'menu')).toBe(true)
    })
  })

  describe('fillApiUrl', () => {
    it('replaces only the given placeholders', () => {
      expect(fillApiUrl(DEFAULT_EVENT_API_URLS.isEnrolled, { userId: 'u1', eventId: 'e1', batchId: undefined }))
        .toBe('/apis/proxies/v8/user/event/read/u1?eventId=e1&batchId=undefined')
      expect(fillApiUrl('/x/<userId>/<other>', { userId: 'u1' })).toBe('/x/u1/<other>')
    })
  })

  describe('applyBaseFilters', () => {
    const base = { resourceType: ['Webinar'], status: ['Live'] }
    it('returns the filters unchanged without base filters', () => {
      const filters = { a: 1 }
      expect(applyBaseFilters(filters, null)).toBe(filters)
      expect(applyBaseFilters(filters, {})).toBe(filters)
    })
    it('fills missing or empty keys from the base filters', () => {
      expect(applyBaseFilters({ resourceType: [] }, base)).toEqual(base)
    })
    it('narrows but never widens a list', () => {
      expect(applyBaseFilters({ resourceType: ['webinar', 'Karmayogi Talk'] }, base).resourceType).toEqual(['webinar'])
      expect(applyBaseFilters({ resourceType: 'Karmayogi Talk' }, base).resourceType).toEqual(['Webinar'])
    })
    it('keeps own scalar values for scalar base filters', () => {
      expect(applyBaseFilters({ category: 'Event' }, { category: 'Other' }).category).toBe('Event')
    })
  })

  describe('readEventPageConfig', () => {
    it('prefers the eventToc form of the route, then the events form of the parent', () => {
      const parent = { snapshot: { data: { pageData: { data: { from: 'events' } } } } }
      expect(readEventPageConfig({ snapshot: { data: { tocPageData: { data: { from: 'toc' } } } }, parent } as any)).toEqual({ from: 'toc' })
      expect(readEventPageConfig({ snapshot: { data: { tocPageData: { data: null } } }, parent } as any)).toEqual({ from: 'events' })
      expect(readEventPageConfig(null)).toEqual({})
    })
  })
})
