import { CommonModule } from '@angular/common';
import { Component, inject, Input, OnInit, signal, ViewChild, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterModule } from '@angular/router';
import { FullCalendarComponent, FullCalendarModule } from '@fullcalendar/angular';
import { CalendarOptions, EventInput } from '@fullcalendar/core/index.js';
import dayGridPlugin from '@fullcalendar/daygrid';
import { IonicModule } from '@ionic/angular';
import { Actions } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { addDays } from 'date-fns';
import { SessionResponse } from 'src/app/models/session.model';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { getTextColor } from 'src/app/utils/color-luminance';
import { getInitials } from 'src/app/utils/helpers';

@Component({
  selector: 'app-public-calendar',
  templateUrl: './public-calendar.component.html',
  styleUrls: ['./public-calendar.component.scss'],
  standalone: true,
  imports: [
    FullCalendarModule,
    IonicModule,
    CommonModule,
    RouterModule,
  ]
})
export class PublicCalendarComponent implements OnInit {

  @Input() userId!: string | null;

  @ViewChild('fullCalendarPublic') fullCalendar!: FullCalendarComponent;

  store = inject(Store);
  actions$ = inject(Actions);

  private currentRangeStart: string = '';
  private currentRangeEnd: string = '';
  private currentSessions: SessionResponse[] = [];

  private today = new Date().toISOString().substring(0, 10);
  private year = new Date().getFullYear();
  private month = new Date().getMonth() + 1;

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
                <ion-icon name='ban-outline' slot='icon-only' class='tw:text-2xl tw:text-neutral-400'></ion-icon>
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
      const viewBookBtns = info.el.querySelectorAll('[data-action="view-book"]');

      viewBookBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const bookId = (btn as HTMLElement).dataset['bookId'];
          if (bookId) {
            // todo
          }
        });
      });
    },
    datesSet: async (info) => {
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

      if (this.userId) {
        this.store.dispatch(SessionActions.publicLoadSessionsCalendar({
          userId: this.userId,
          params: { limit: 100, offset: 0, month, year }
        }));
      }

      setTimeout(() => this.hideOtherMonthRows(), 0);
    }
  });

  constructor() {
    this.actions$.pipe(takeUntilDestroyed()).subscribe((action: any) => {
      if (action.type === SessionActions.publicLoadSessionsCalendarSuccess.type) {
        this.currentSessions = action.result.results ?? [];
        const events = this.sessionsToEvents(
          this.currentSessions,
          this.currentRangeStart,
          this.currentRangeEnd
        );
        this.calendarOptions.update(opts => ({ ...opts, events }));
      }
    });
  }

  ngOnInit() { }

  ionViewDidEnter() {
    this.hideOtherMonthRows();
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
