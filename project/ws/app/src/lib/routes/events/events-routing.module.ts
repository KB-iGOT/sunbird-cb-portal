import { NgModule } from '@angular/core'
import { Routes, RouterModule } from '@angular/router'
import { ViewerResolve } from '@ws/viewer/src/lib/viewer.resolve'
import { EventDetailComponent } from './routes/event-detail/event-detail.component'
import { EventPlayerComponent } from './routes/event-player/event-player.component'
import { EventPdfPlayerComponent } from './components/event-pdf-player/event-pdf-player.component'
import { EventYouTubeComponent } from './components/event-you-tube/event-you-tube.component'
import { EventResolve } from './services/event-resolver.resolve'
import { EventsHomeV2Component } from './routes/events-home-v2/events-home-v2.component'
import { ViewAllComponent } from './routes/view-all/view-all.component'
import { SeeAllComponent } from './routes/events/see-all/see-all.component'
import { EventVideoPlayerComponent } from './components/event-video-player/event-video-player.component'
import { EventsV2Component } from './routes/events-v2/events-v2.component'
import { eventsFormResolver } from './services/events-form.resolver'
import { MyAllEventsComponent } from './routes/events/my-all-events/my-all-events.component'

const routes: Routes = [
  {
    path: '',
    component: EventsHomeV2Component,
    data: {
      pageId: '',
      module: '',
    },
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'home',
      },
      {
        path: 'home',
        component: EventsV2Component,
        data: {
          pageType: 'feature',
          pageKey: 'event',
          pageId: 'app/event-hub',
          module: 'Events',
          eventsFormScope: 'hub',
        },
        resolve: {
          pageData: eventsFormResolver,
        },
      },
      {
        path: 'see-all',
        component: SeeAllComponent,
        data: {
          pageId: 'see-all',
          module: 'Events',
          eventsFormScope: 'hub',
        },
        resolve: {
          pageData: eventsFormResolver,
        },
      },
      {
        path: 'my-events',
        component: MyAllEventsComponent,
        data: {
          pageId: 'my-events',
          module: 'Events',
          eventsFormScope: 'hub',
        },
        resolve: {
          pageData: eventsFormResolver,
        },
      },
      {
        path: 'view-all',
        component: ViewAllComponent,
        data: {
          pageId: 'view-all',
          module: 'Events',
          eventsFormScope: 'hub',
        },
        resolve: {
          pageData: eventsFormResolver,
        },
      },
      {
        path: 'home/:eventId',
        component: EventDetailComponent,
        data: {
          pageId: 'home/:eventId',
          module: 'Events',
          // role based `eventToc` form (falls back to the `events` form)
          eventsFormScope: 'toc',
        },
        resolve: {
          tocPageData: eventsFormResolver,
        },
      },
      {
        path: 'player/:eventId',
        component: EventPlayerComponent,
        children: [
          {
            path: 'pdf',
            component: EventPdfPlayerComponent,
            data: {
              resourceType: 'pdf',
              module: 'Events',
              pageId: 'pdf',
            },
            resolve: {
              content: ViewerResolve,
            },
          },
          {
            path: 'youtube/:videoId',
            component: EventYouTubeComponent,
            data: {
              resourceType: 'youtube',
              module: 'Events',
              pageId: 'youtube',
              eventsFormScope: 'toc',
            },
            resolve: {
              content: EventResolve,
              pageData: eventsFormResolver,
            },
          },
          {
            path: 'video/:videoId',
            component: EventVideoPlayerComponent,
            data: {
              resourceType: 'video',
              module: 'Events',
              pageId: 'video',
              eventsFormScope: 'toc',
            },
            resolve: {
              content: EventResolve,
              pageData: eventsFormResolver,
            },
          },
        ],
        data: {
          resourceType: 'pdf',
          module: 'Events',
          pageId: 'player/:eventId',
          eventsFormScope: 'toc',
        },
        resolve: {
          content: ViewerResolve,
          tocPageData: eventsFormResolver,
        },
      },
    ],
  },
]

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
  providers: [
  ],
})
export class EventsRoutingModule { }
