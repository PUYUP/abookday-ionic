import {
  Component,
  ElementRef,
  HostListener,
  inject,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { StreakComponent } from '../components/streak/streak.component';
import { BookGraphComponent } from '../components/book-graph/book-graph.component';
import { SessionListComponent } from '../components/session-list/session-list.component';
import { HashtagsListComponent } from '../components/hashtags-list/hashtags-list.component';

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss'],
  standalone: false,
})
export class Tab1Page {

  @ViewChild(StreakComponent) streakComponent!: StreakComponent;
  @ViewChild(BookGraphComponent) bookGraphComponent!: BookGraphComponent;
  @ViewChild(SessionListComponent) sessionListComponent!: SessionListComponent;
  @ViewChild(HashtagsListComponent) hashtagsListComponent!: HashtagsListComponent;

  router = inject(Router);
  route = inject(ActivatedRoute);

  graphWrapperHeight = 0;

  @ViewChild('graphWrapper')
  graphWrapper!: ElementRef<HTMLElement>;

  constructor() {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      const refresh = this.route.snapshot.queryParamMap.get('refresh');
      if (refresh) {
        this.sessionListComponent.ngOnInit();
        this.bookGraphComponent.ngOnInit();
        this.streakComponent.ngOnInit();
        this.hashtagsListComponent.ngOnInit();

        // we need clear params after read
        setTimeout(() => {
          this.router.navigate([], {
            queryParams: {}
          });
        }, 1000);
      }
    });
  }

  ionViewDidEnter() {
    this.updateGraphWrapperHeight();
  }

  @HostListener('window:resize')
  onResize() {
    this.updateGraphWrapperHeight();
  }

  private updateGraphWrapperHeight() {
    if (!this.graphWrapper) return;

    this.graphWrapperHeight =
      this.graphWrapper.nativeElement.offsetHeight;
  }
}