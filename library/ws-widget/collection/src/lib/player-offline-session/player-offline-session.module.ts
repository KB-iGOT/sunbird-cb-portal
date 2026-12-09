import { NgModule } from '@angular/core'
import { CommonModule } from '@angular/common'
import { ReactiveFormsModule } from '@angular/forms'
import { BtnFullscreenModule } from '../btn-fullscreen/btn-fullscreen.module'
import { PlayerOfflineSessionComponent } from './player-offline-session.component'
import { AttendanceCardModule } from './../_common/attendance-card/attendance-card.module'
import { MatButtonModule } from '@angular/material/button'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatIconModule } from '@angular/material/icon'
import { MatInputModule } from '@angular/material/input'
import { MatMenuModule } from '@angular/material/menu'
import { MatSliderModule } from '@angular/material/slider'
import { MatToolbarModule } from '@angular/material/toolbar'
import { WidgetResolverModule } from '@sunbird-cb/resolver'
import { LiveInteractionPlayModule } from '@sunbird-cb/live-interaction'
@NgModule({
    declarations: [PlayerOfflineSessionComponent],
    imports: [
        CommonModule,
        MatInputModule,
        MatIconModule,
        MatFormFieldModule,
        MatMenuModule,
        MatButtonModule,
        MatSliderModule,
        MatToolbarModule,
        ReactiveFormsModule,
        BtnFullscreenModule,
        MatInputModule,
        AttendanceCardModule,
        WidgetResolverModule,
        LiveInteractionPlayModule,
    ],
    exports: [PlayerOfflineSessionComponent]
})
export class PlayerOfflineSessionModule { }
