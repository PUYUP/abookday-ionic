import { IonicModule } from '@ionic/angular';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Tab1Page } from './tab1.page';
import { ExploreContainerComponentModule } from '../explore-container/explore-container.module';

import { Tab1PageRoutingModule } from './tab1-routing.module';
import { BookGraphComponent } from '../components/book-graph/book-graph.component';
import { StreakComponent } from '../components/streak/streak.component';
import { SessionListComponent } from '../components/session-list/session-list.component';
import { HashtagsListComponent } from '../components/hashtags-list/hashtags-list.component';

@NgModule({
  imports: [
    IonicModule,
    CommonModule,
    FormsModule,
    ExploreContainerComponentModule,
    Tab1PageRoutingModule,
    BookGraphComponent,
    StreakComponent,
    SessionListComponent,
    HashtagsListComponent,
  ],
  declarations: [Tab1Page]
})
export class Tab1PageModule { }
