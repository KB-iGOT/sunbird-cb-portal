import { SafeResourceUrl } from '@angular/platform-browser'
import { LearnerSessionResource } from '@sunbird-cb/toc'
import { LiContext } from '@sunbird-cb/live-interaction'

export interface IWidgetsPlayerOfflineSessionData {
  identifier: string
  disableTelemetry?: boolean
  collectionId?: string
  mimeType?: any
  contentType?: any
  courseName?: any
  progressStatus?: any
  content?: any
  sessionData?: any
  /** true when the batch has no session with this id ("This session isn't available") */
  sessionUnavailable?: boolean
}

export interface IPlayerOfflineSession {
  identifier?: string
  disableTelemetry?: boolean
  hideControls?: boolean
  contentType?: any
}

/** what the stage shows for the current selection */
export type OfflineSessionStageView =
  | 'empty'
  | 'player'
  | 'video'
  | 'audio'
  | 'html'
  | 'link'
  | 'document'
  | 'liveInteraction'
  | 'unknown'

export interface IOfflineSessionStage {
  view: OfflineSessionStageView
  /** the selected resource; null for the empty state */
  resource: LearnerSessionResource | null
  /** pdf / youtube: the widget resolver config of the player */
  player?: any
  /** video / audio: the src of the native media element */
  mediaUrl?: string
  /** html: the sandboxed iframe source */
  frameUrl?: SafeResourceUrl
  /** link: the host name shown on the card */
  host?: string
  /** document: the file type shown on the card (e.g. DOCX) */
  fileType?: string
  /** liveInteraction: which Live Interaction of which batch session; null when the URL lacks one of them */
  liContext?: LiContext | null
}
