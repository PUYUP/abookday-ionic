import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { IonicModule, NavController } from '@ionic/angular';
import { FullCalendarModule } from '@fullcalendar/angular';
import dayGridPlugin from '@fullcalendar/daygrid';
import { CalendarOptions, EventInput } from '@fullcalendar/core';
import { Store } from '@ngrx/store';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Actions } from '@ngrx/effects';
import { SessionResponse } from 'src/app/models/session.model';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-archive',
  templateUrl: './archive.page.html',
  styleUrls: ['./archive.page.scss'],
  standalone: true,
  imports: [CommonModule, IonicModule, FullCalendarModule, RouterModule],
})
export class ArchivePage implements OnInit {

  store = inject(Store);
  actions$ = inject(Actions);
  navCtrl = inject(NavController);
  router = inject(Router);

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  calendarEvents: WritableSignal<EventInput[]> = signal([]);

  // ✅ Simpan rentang tanggal aktif dari datesSet
  private currentRangeStart: string = '';
  private currentRangeEnd: string = '';

  readonly PLACEHOLDER_COVER = 'https://ionicframework.com/docs/img/demos/thumbnail.svg'; // 👈 ganti sesuai assetmu

  calendarOptions: WritableSignal<CalendarOptions> = signal({
    initialView: 'dayGridMonth',
    plugins: [dayGridPlugin],
    height: 'auto',
    events: [],
    eventContent: (arg) => {
      const covers: { coverUrl: string; bookId: string }[] = arg.event.extendedProps['covers'];
      const isPlaceholder: boolean = arg.event.extendedProps['isPlaceholder'];
      const count = covers.length;

      const imgsHtml = covers.map((item, i) => {
        const cover = `
          <img
            src="${item.coverUrl}"
            style="
              z-index: ${i};
              width: ${count > 1 ? 'calc(50% - var(--tw-spacing, 0.25rem) * 0.5)' : '100%'};
              ${isPlaceholder ? 'opacity: 0.25; filter: grayscale(1);' : ''}
            "
            class='tw:aspect-[1/1.4] tw:object-cover'
            onerror="this.style.display='none'"
            data-action="view-book"
            data-book-id="${item.bookId}"
          />
        `;

        if (isPlaceholder) {
          return `
            <ion-button class='add-session-button tw:w-full tw:h-full tw:flex tw:justify-center tw:items-center tw:m-0' color='light' data-action="add-session">
              <ion-icon name='add-outline' slot='icon-only' class='tw:text-2xl tw:text-neutral-400'></ion-icon>
            </ion-button>
          `;
        }

        return cover;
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
            this.router.navigate(['/archive/' + bookId], { queryParams: { id: bookId } });
          }
        });
      });

      if (addSessionBtn) {
        addSessionBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.router.navigate(['/progress-editor'], { queryParams: { date: info.event.startStr } })
        });
      }
    },
    datesSet: (info) => {
      // ✅ Simpan rentang aktif sebelum dispatch
      this.currentRangeStart = info.view.currentStart.toISOString().substring(0, 10);
      this.currentRangeEnd = info.view.currentEnd.toISOString().substring(0, 10);

      const year = info.view.currentStart.getFullYear();
      const month = info.view.currentStart.getMonth() + 1;
      this.store.dispatch(SessionActions.loadSessionsCalendar({
        params: { limit: 100, offset: 0, month, year }
      }));
    }
  });

  constructor() {
    this.actions$.pipe(takeUntilDestroyed()).subscribe((action: any) => {
      if (action.type === SessionActions.loadSessionsCalendarSuccess.type) {
        const sessions: SessionResponse[] = action.result.results ?? [];
        // ✅ Kirim rentang aktif ke sessionsToEvents
        const events = this.sessionsToEvents(sessions, this.currentRangeStart, this.currentRangeEnd);
        this.calendarOptions.update(opts => ({ ...opts, events }));
      }
    });
  }

  ngOnInit() { }

  // ✅ Helper: generate semua tanggal dalam rentang [start, end)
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

  private sessionsToEvents(
    sessions: SessionResponse[],
    rangeStart: string,
    rangeEnd: string
  ): EventInput[] {
    // Group sessions by date — simpan { coverUrl, bookId }
    const byDate = new Map<string, { coverUrl: string; bookId: string }[]>();

    for (const session of sessions) {
      const date = session.startTime.substring(0, 10);

      if (!byDate.has(date)) {
        byDate.set(date, []);
      }

      const covers = byDate.get(date)!;
      const alreadyAdded = covers.some(c => c.coverUrl === session.book.coverUrl);

      if (!alreadyAdded) {
        covers.push({
          coverUrl: session.book.coverUrl as string,
          bookId: String(session.book.id),
        });
      }
    }

    // Fill hari kosong dengan placeholder
    if (rangeStart && rangeEnd) {
      const allDates = this.generateDateRange(rangeStart, rangeEnd);
      for (const date of allDates) {
        if (!byDate.has(date)) {
          byDate.set(date, [{ coverUrl: this.PLACEHOLDER_COVER, bookId: '' }]);
        }
      }
    }

    return Array.from(byDate.entries()).map(([date, covers]) => {
      const isPlaceholder = covers.length === 1 && covers[0].coverUrl === this.PLACEHOLDER_COVER;

      return {
        start: date,
        allDay: true,
        title: '',
        extendedProps: { covers, isPlaceholder },
        display: 'block',
        backgroundColor: 'transparent',
        borderColor: 'transparent',
      };
    });
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }
}