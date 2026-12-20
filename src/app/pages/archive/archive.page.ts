import { AsyncPipe, CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, ViewChild, WritableSignal } from '@angular/core';
import { IonicModule, NavController } from '@ionic/angular';
import { FullCalendarComponent, FullCalendarModule } from '@fullcalendar/angular';
import dayGridPlugin from '@fullcalendar/daygrid';
import { CalendarOptions, EventInput } from '@fullcalendar/core';
import { select, Store } from '@ngrx/store';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Actions } from '@ngrx/effects';
import { SessionResponse } from 'src/app/models/session.model';
import { Router, RouterModule } from '@angular/router';
import { BookListFilter } from 'src/app/models/book.models';
import { BookActions } from 'src/app/states/actions/book.actions';
import { addDays, subDays } from 'date-fns';
import { combineLatest, map } from 'rxjs';
import { selectLoadAll } from 'src/app/states/selectors/book.selectors';
import { selectSessionsCalendar } from 'src/app/states/selectors/session.selectors';
import { getInitials } from 'src/app/utils/helpers';
import { getTextColor } from 'src/app/utils/color-luminance';
import { BookItemComponent } from 'src/app/components/book-item/book-item.component';
import { Gesture, GestureController } from '@ionic/angular';

@Component({
  selector: 'app-archive',
  templateUrl: './archive.page.html',
  styleUrls: ['./archive.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    FullCalendarModule,
    RouterModule,
    AsyncPipe,
    BookItemComponent,
  ],
})
export class ArchivePage implements OnInit {

  @ViewChild('fullCalendar') fullCalendar!: FullCalendarComponent;

  store = inject(Store);
  actions$ = inject(Actions);
  navCtrl = inject(NavController);
  router = inject(Router);
  gestureCtrl = inject(GestureController);

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  calendarEvents: WritableSignal<EventInput[]> = signal([]);

  private startX: number = 0;
  private currentRangeStart: string = '';
  private currentRangeEnd: string = '';
  private currentSessions: SessionResponse[] = [];
  private filter: BookListFilter = {
    limit: 25,
    offset: 0,
  }

  private today = new Date().toISOString().substring(0, 10);
  readonly PLACEHOLDER_COVER = 'https://ionicframework.com/docs/img/demos/thumbnail.svg';

  calendarOptions: WritableSignal<CalendarOptions> = signal({
    initialView: 'dayGridMonth',
    plugins: [dayGridPlugin],
    validRange: {
      end: addDays(this.today, 0),
    },
    height: 'auto',
    timeZone: 'local',
    events: [],
    eventContent: (arg) => {
      const covers: { cover_url: string; bookId: string; title: string; progress_bar_color: string }[] = arg.event.extendedProps['covers'];
      const isPlaceholder: boolean = arg.event.extendedProps['isPlaceholder'];
      const isSkeleton: boolean = arg.event.extendedProps['isSkeleton'];
      const count = covers.length;

      // Tampilkan skeleton shimmer selama data loading
      if (isSkeleton) {
        return {
          html: `
            <div class="tw:w-full tw:aspect-[1/1.4] skeleton-shimmer"></div>
          `
        };
      }

      const imgsHtml = covers.slice(0, 4).map((item, i) => {
        if (isPlaceholder) {
          return `
            <ion-button class='add-session-button tw:w-full tw:h-full tw:flex tw:justify-center tw:items-center tw:m-0' color='light' data-action="add-session">
              <ion-icon name='add-outline' slot='icon-only' class='tw:text-2xl tw:text-neutral-400'></ion-icon>
            </ion-button>
          `;
        }

        const coverImg = `<img
          src="${item.cover_url}"
          style="
            z-index: ${i};
            width: ${count > 1 ? 'calc(50% - var(--tw-spacing, 0.25rem) * 0.5)' : '100%'};
          "
          class='tw:aspect-[1/1.4] tw:object-cover tw:cursor-pointer'
          onerror="this.style.display='none'"
          data-action="view-book"
          data-book-id="${item.bookId}"
        />`;

        const fakeCover = `<div
          data-action="view-book"
          data-book-id="${item.bookId}"
          style="
            z-index: ${i};
            width: ${count > 1 ? 'calc(50% - var(--tw-spacing, 0.25rem) * 0.5)' : '100%'};
            background-color: ${item.progress_bar_color};
            color: ${getTextColor(item.progress_bar_color)};
            font-size: ${count > 1 ? '10px' : '16px'};
          "
          class="tw:aspect-[1/1.4] tw:object-cover tw:cursor-pointer tw:flex tw:items-center tw:justify-center tw:font-bold"
        >
          ${getInitials(item.title)}
        </div>`;

        return `
          ${item.cover_url ? coverImg : fakeCover}
        `;
      }).join('');

      return {
        html: `
          <div class='tw:w-full tw:flex tw:flex-${count > 2 ? 'row' : 'col'} tw:flex-wrap tw:gap-0.5 tw:items-center ${isPlaceholder ? 'tw:aspect-[1/1.4]' : ''}'>
            ${imgsHtml}
          </div>
        `
      };
    },
    eventDidMount: (info) => {
      const addSessionBtn = info.el.querySelector('[data-action="add-session"]');
      const viewBookBtns = info.el.querySelectorAll('[data-action="view-book"]');

      viewBookBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const bookId = (btn as HTMLElement).dataset['bookId'];
          if (bookId) {
            this.router.navigate(['/archive/' + bookId]);
          }
        });
      });

      if (addSessionBtn) {
        addSessionBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.router.navigate(['/progress-editor'], { queryParams: { date: info.event.startStr } });
        });
      }
    },
    datesSet: (info) => {
      this.currentRangeStart = addDays(info.view.currentStart, 1).toISOString().substring(0, 10);
      this.currentRangeEnd = addDays(info.view.currentEnd, 0).toISOString().substring(0, 10);

      // Langsung tampilkan skeleton di semua cell sebelum fetch data
      const skeletonEvents = this.generateSkeletonEvents(
        this.currentRangeStart,
        this.currentRangeEnd
      );
      this.calendarOptions.update(opts => ({ ...opts, events: skeletonEvents }));

      const year = info.view.currentStart.getFullYear();
      const month = info.view.currentStart.getMonth() + 1;
      this.store.dispatch(SessionActions.loadSessionsCalendar({
        params: { limit: 100, offset: 0, month, year }
      }));

      setTimeout(() => this.hideOtherMonthRows(), 0);
    }
  });

  cl$ = combineLatest({
    books: this.store.pipe(select(selectLoadAll)),
    sessions: this.store.pipe(select(selectSessionsCalendar)),
  }).pipe(
    takeUntilDestroyed(),
    map(({ books, sessions }) => ({ books, sessions }))
  );

  constructor() {
    this.actions$.pipe(takeUntilDestroyed()).subscribe((action: any) => {
      if (action.type === SessionActions.loadSessionsCalendarSuccess.type) {
        this.currentSessions = action.result.results ?? [];
        const events = this.sessionsToEvents(
          this.currentSessions,
          this.currentRangeStart,
          this.currentRangeEnd
        );
        this.calendarOptions.update(opts => ({ ...opts, events }));
      }

      if (action.type === SessionActions.addSessionSuccess.type) {
        const newSession: SessionResponse = action.result;
        this.currentSessions = [...this.currentSessions, newSession];
        const events = this.sessionsToEvents(
          this.currentSessions,
          this.currentRangeStart,
          this.currentRangeEnd
        );
        this.calendarOptions.update(opts => ({ ...opts, events }));
      }

      if (
        action.type === BookActions.deleteBookSuccess.type ||
        action.type === SessionActions.deleteSessionSuccess.type
      ) {
        const isBook = action.type === BookActions.deleteBookSuccess.type;
        this.currentSessions = this.currentSessions.filter(
          session => (isBook ? session.book_id : session.id) !== action.id
        );
        const events = this.sessionsToEvents(
          this.currentSessions,
          this.currentRangeStart,
          this.currentRangeEnd
        );
        this.calendarOptions.update(opts => ({ ...opts, events }));
      }
    });
  }

  ngOnInit() {
    this.store.dispatch(BookActions.loadBooks({ params: this.filter }));
  }

  private generateDateRange(startStr: string, endStr: string): string[] {
    const dates: string[] = [];
    const current = new Date(startStr);
    const end = new Date(endStr);

    while (current < end) {
      dates.push(current.toISOString().substring(0, 10));
      current.setDate(current.getDate() + 1);
    }

    return dates;
  }

  // Generate skeleton placeholder untuk semua cell saat loading
  private generateSkeletonEvents(rangeStart: string, rangeEnd: string): EventInput[] {
    if (!rangeStart || !rangeEnd) return [];

    const allDates = this.generateDateRange(rangeStart, rangeEnd);

    return allDates.map(date => ({
      start: date,
      allDay: true,
      title: '',
      extendedProps: {
        covers: [],
        isPlaceholder: false,
        isSkeleton: true,
      },
      display: 'block',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    }));
  }

  private sessionsToEvents(
    sessions: SessionResponse[],
    rangeStart: string,
    rangeEnd: string
  ): EventInput[] {
    const byDate = new Map<string, { cover_url: string; bookId: string; title: string; progress_bar_color: string }[]>();

    for (const session of sessions) {
      const date = session.start_time.substring(0, 10);

      if (!byDate.has(date)) {
        byDate.set(date, []);
      }

      const covers = byDate.get(date)!;
      const alreadyAdded = covers.some(c => c.cover_url === session.book.cover_url);

      if (!alreadyAdded) {
        covers.push({
          cover_url: session.book.cover_url as string,
          bookId: String(session.book.id),
          title: session.book.title,
          progress_bar_color: session.book.progress_bar_color,
        });
      }
    }

    // Tanggal tanpa sesi → tampilkan tombol "add"
    if (rangeStart && rangeEnd) {
      const allDates = this.generateDateRange(rangeStart, addDays(this.today, 1).toDateString());
      for (const date of allDates) {
        if (!byDate.has(date)) {
          byDate.set(date, [{ cover_url: this.PLACEHOLDER_COVER, bookId: '', title: '', progress_bar_color: '' }]);
        }
      }
    }

    return Array.from(byDate.entries()).map(([date, covers]) => {
      const isPlaceholder = covers.length === 1 && covers[0].cover_url === this.PLACEHOLDER_COVER;

      return {
        start: date,
        allDay: true,
        title: '',
        extendedProps: { covers, isPlaceholder, isSkeleton: false },
        display: 'block',
        backgroundColor: 'transparent',
        borderColor: 'transparent',
      };
    });
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
    this.hideOtherMonthRows();

    if (this.fullCalendar) {
      const gesture: Gesture = this.gestureCtrl.create({
        // @ts-ignore
        el: this.fullCalendar.element.nativeElement,
        gestureName: 'calendar-swipe',
        threshold: 0,
        onStart: (ev) => {
          this.startX = ev.currentX;
        },
        onEnd: (ev) => {
          const deltaX = ev.currentX - this.startX;
          const calendarApi = this.fullCalendar.getApi();

          if (deltaX < -50) {
            calendarApi.next();
          } else if (deltaX > 50) {
            calendarApi.prev();
          }
        }
      }, true);

      gesture.enable();
    }
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

  private hideOtherMonthRows() {
    const table = document.querySelector('.fc-scrollgrid-sync-table');
    if (!table) return;

    const rows = table.querySelectorAll('tbody tr[role="row"]');

    rows.forEach((row) => {
      const cells = row.querySelectorAll('td[role="gridcell"]');
      if (cells.length === 0) return;

      const allOther = Array.from(cells).every(cell =>
        cell.classList.contains('fc-day-other')
      );

      if (allOther) {
        (row as HTMLElement).style.display = 'none';
      }
    });
  }

}