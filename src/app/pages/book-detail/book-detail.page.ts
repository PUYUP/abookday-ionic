import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, ElementRef, inject, OnInit, signal, ViewChild, WritableSignal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AlertController, IonActionSheet, IonicModule, NavController } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { combineLatest, map, Observable } from 'rxjs';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { BookActions } from 'src/app/states/actions/book.actions';
import { selectCurrentBook, selectLoadById } from 'src/app/states/selectors/book.selectors';
import { Chart, registerables } from 'chart.js';
import { SessionResponse } from 'src/app/models/session.model';
import { Actions } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { selectAllSessionsByBookId } from 'src/app/states/selectors/session.selectors';
import groupByDate, { getInitials } from 'src/app/utils/helpers';
import { BookRecapComponent } from 'src/app/components/notes/book-recap.component';
import { NoteCardComponent } from 'src/app/components/notes/note-card.component';
import { NoteEditorComponent } from 'src/app/components/notes/note-editor.component';
import { NoteWithProgress } from 'src/app/models/note.model';
import { NoteService } from 'src/app/services/note.service';
import { StatsService } from 'src/app/services/stats.service';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { format } from 'date-fns';
import { toLocalDate } from 'src/app/utils/dates';

Chart.register(...registerables);

@Component({
  selector: 'app-book-detail',
  templateUrl: './book-detail.page.html',
  styleUrls: ['./book-detail.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    RouterModule,
    FloorPipe,
    GetTextColorPipe,
    NoteCardComponent,
    NoteEditorComponent,
    BookRecapComponent,
  ]
})
export class BookDetailPage implements OnInit {

  @ViewChild('chartCanvas') chartCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('sessionActionSheet') sessionActionSheet!: IonActionSheet;

  showToolbarShadow: WritableSignal<boolean> = signal(false);
  route = inject(ActivatedRoute);
  router = inject(Router);
  store = inject(Store);
  actions$ = inject(Actions);
  destroyRef = inject(DestroyRef);
  navCtrl = inject(NavController);
  alertCtrl = inject(AlertController);

  bookId: string | null = this.route.snapshot.paramMap.get('bookId');
  stats = inject(StatsService);
  finishEstimate: WritableSignal<Date | null> = signal(null);

  noteService = inject(NoteService);
  notes: WritableSignal<NoteWithProgress[]> = signal([]);
  notesBySession = computed(() => {
    const groups = new Map<string, NoteWithProgress[]>();
    // within one session in the order they were written
    for (const note of [...this.notes()].reverse()) {
      groups.set(note.session_id, [...(groups.get(note.session_id) ?? []), note]);
    }
    return groups;
  });
  /** The note being changed, or null for a new one of this session */
  noteEditor: WritableSignal<{ sessionId: string; note: NoteWithProgress | null } | null> = signal(null);

  showChart: WritableSignal<boolean> = signal(false);
  private chart!: Chart;

  sessions$ = new Observable<{ result: any, loading: boolean }>();
  cl$ = combineLatest({
    book: this.store.pipe(select(selectCurrentBook(String(this.bookId)))),
    loadById: this.store.pipe(select(selectLoadById)),
    sessions: this.store.pipe(select(selectAllSessionsByBookId)),
  }).pipe(
    map(({ book, loadById, sessions }) => ({ book, loadById, sessions: groupByDate(sessions.result.results) })),
    takeUntilDestroyed(this.destroyRef)
  );

  getInitial = getInitials;

  // session actions
  selectedSession: SessionResponse | null = null;
  public actionSheetButtons = [
    {
      icon: 'chatbox-ellipses-outline',
      text: 'Add note or quote',
      handler: () => {
        if (this.selectedSession) this.noteEditor.set({ sessionId: this.selectedSession.id, note: null });
      }
    },
    {
      icon: 'pencil-outline',
      text: 'Edit',
      handler: () => {
        if (this.selectedSession) {
          this.router.navigate(['progress-editor', this.selectedSession.id], {
            queryParams: {
              book: this.bookId,
            }
          });
        }
      }
    },
    {
      icon: 'trash-outline',
      text: 'Delete',
      role: 'destructive',
      handler: async () => {
        const alert = await this.alertCtrl.create({
          header: 'Delete Session',
          message: this.notesBySession().has(this.selectedSession?.id ?? '')
            ? 'This also deletes the notes and quotes of this session.'
            : 'Are you sure you want to delete this session?',
          buttons: [
            {
              text: 'Cancel',
              role: 'cancel',
            },
            {
              text: 'Delete',
              handler: () => {
                if (this.selectedSession) {
                  this.store.dispatch(SessionActions.deleteSession({
                    id: this.selectedSession.id,
                    seconds_read: this.selectedSession.seconds_read,
                    date: format(this.selectedSession.start_time, 'yyyy-MM-dd'),
                  }));
                  this.selectedSession = null;
                }
              }
            }
          ]
        });
        await alert.present();
      }
    },
    {
      icon: 'close-outline',
      text: 'Cancel',
      role: 'cancel',
    },
  ];

  constructor() {
    this.sessions$ = this.store.pipe(
      select(selectAllSessionsByBookId),
      map((state) => {
        return {
          result: {
            ...state.result,
            results: groupByDate(state.result.results) as any,
          } as any,
          loading: state.loading,
        } as any;
      })
    );
    this.actions$.pipe(takeUntilDestroyed()).subscribe(async (action: any) => {
      if (action.type === SessionActions.deleteSessionSuccess.type) this.loadNotes();

      if (action.type === SessionActions.loadSessionsByBookIdSuccess.type) {
        setTimeout(() => {
          if (action.result.count > 1) {
            this.renderChart(action.result.results.slice(0, 50));
          } else {
            this.showChart.set(false);
          }
        }, 250)
      }
    });
  }

  async loadNotes() {
    this.notes.set(await this.noteService.list({ book_id: this.bookId, limit: 1000 }));
  }

  ngOnInit() {
    if (this.bookId) {
      this.store.dispatch(BookActions.loadBookById({ id: this.bookId }));
    }
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
    if (this.bookId) {
      this.loadNotes();
      this.stats.finishEstimate(this.bookId).then(date => this.finishEstimate.set(date));
      this.store.dispatch(SessionActions.clearSessionsByBookId());
      this.store.dispatch(SessionActions.loadSessionsByBookId({
        params: {
          limit: 500,
          offset: 0,
          book_id: this.bookId,
        }
      }));
    }
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
    this.store.dispatch(SessionActions.clearSessionsByBookId());

    if (this.chart) {
      this.chart.destroy();
    }
  }

  /**
   * Chart
   */
  private getDayKey(isoString: string): string {
    return toLocalDate(isoString);
  }

  private groupByDay(sessions: SessionResponse[]): Record<string, number> {
    const grouped: Record<string, number> = {};
    sessions.forEach((s) => {
      const day = this.getDayKey(s.end_time);
      grouped[day] = (grouped[day] || 0) + s.seconds_read;
    });
    return grouped;
  }

  // private computeStats() {
  //   const grouped = this.groupByDay();
  //   const days = Object.keys(grouped);

  //   this.totalSessions = this.sessions.length;
  //   this.totalSeconds = Object.values(grouped).reduce((a, b) => a + b, 0);
  //   this.avgSeconds = days.length > 0 ? this.totalSeconds / days.length : 0;
  // }

  formatMinutes(secs: number): string {
    const m = Math.round(secs / 60);
    if (m < 60) return `${m} mnt`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem > 0 ? `${h}j ${rem}mnt` : `${h}j`;
  }

  private renderChart(sessions: SessionResponse[]) {
    // Destroy existing chart before creating a new one
    if (this.chart) {
      this.chart.destroy();
      this.showChart.set(false);
    }

    const grouped = this.groupByDay(sessions);
    const days = Object.keys(grouped).sort();

    const minuteData = days.map((d) => Math.round(grouped[d] / 60));
    const labels = days.map((d) => {
      const [, m, day] = d.split('-');
      return `${day}/${m}`;
    });

    const canvasEl = document.getElementById('chartCanvas') as HTMLCanvasElement;
    const ctx = canvasEl.getContext('2d')!;

    const height = canvasEl.offsetHeight - 40 || 280;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(93,202,165,0.25)');
    gradient.addColorStop(1, 'rgba(93,202,165,0.00)');

    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Read times (in minutes)',
            data: minuteData,
            fill: true,
            backgroundColor: gradient,
            borderColor: '#5DCAA5',
            borderWidth: 2,
            pointBackgroundColor: '#5DCAA5',
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointRadius: 5,
            pointHoverRadius: 7,
            tension: 0.4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          onComplete: () => {
            this.showChart.set(true);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            padding: 10,
            callbacks: {
              label: (ctx) => ` ${ctx.parsed.y} min`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 12 }, autoSkip: false, maxRotation: 0 },
            border: { display: false },
          },
          y: {
            grid: { display: false },
            ticks: {
              font: { size: 12 },
              callback: (v) => `${v}`,
            },
            border: { display: false },
            beginAtZero: true,
          },
        },
      },
    });
  }

  /**
   * Session actions tools
   */
  async sessionAction(session: SessionResponse) {
    this.selectedSession = session;
    await this.sessionActionSheet.present();
  }

}
