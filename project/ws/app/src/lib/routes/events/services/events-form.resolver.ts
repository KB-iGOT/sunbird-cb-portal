import { inject } from '@angular/core'
import { ResolveFn } from '@angular/router'
import { IResolveResponse } from '@sunbird-cb/utils-v2'
import { catchError, map, of } from 'rxjs'
import { IEventsFormData, IEventTocFormData, TEventsFormScope } from './events-config.model'
import { EventsConfigService } from './events-config.service'

/**
 * Resolves the user's role based Events form as `{ data, error }`, like the page resolvers, so pages keep
 * reading `route.data.<key>.data`. Route data `eventsFormScope`: `hub` (default) reads the `events` form,
 * `toc` the `eventToc` form (event details page, player), which falls back to the `events` form.
 * A failed read resolves with the error instead of blocking navigation.
 */
export const eventsFormResolver: ResolveFn<IResolveResponse<IEventsFormData | IEventTocFormData>> = route => {
  const scope: TEventsFormScope = route.data?.['eventsFormScope'] === 'toc' ? 'toc' : 'hub'
  return inject(EventsConfigService).load(scope).pipe(
    map(data => ({ data: data ?? null, error: null })),
    catchError(error => of({ error, data: null })),
  )
}
