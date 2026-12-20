import { AsyncPipe, CommonModule, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal, ViewChild } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import * as ProgressBar from 'progressbar.js';
import { endOfWeek, format, startOfWeek } from 'date-fns';
import { RouterModule } from '@angular/router';
import { combineLatest, map } from 'rxjs';
import { select, Store } from '@ngrx/store';
import { selectConfigs, selectLoadApps } from 'src/app/states/selectors/app.selectors';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { selectStreaks } from 'src/app/states/selectors/session.selectors';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { Actions, ofType } from '@ngrx/effects';
import { BookActions } from 'src/app/states/actions/book.actions';
import { DayStreak } from 'src/app/models/session.model';
import { StreakProgressComponent } from './straek.progress';
import { AppActions } from 'src/app/states/actions/app.actions';

@Component({
  selector: 'app-streak',
  templateUrl: './streak.component.html',
  styleUrls: ['./streak.component.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
    AsyncPipe,
    DecimalPipe,
    StreakProgressComponent,
  ]
})
export class StreakComponent implements OnInit {

  store = inject(Store);
  actions$ = inject(Actions);

  readonly SLOT_H = 68;   // tinggi satu digit-cell (px) — harus sama dengan CSS
  readonly DURATION = 440;  // durasi animasi (ms)
  readonly MAX_DELAY = 80;  // stagger acak antar digit (ms)

  currentValue = 500;
  isAnimating = false;
  today: string = new Date().toISOString();
  weekStart: string = startOfWeek(this.today, { weekStartsOn: 1 }).toISOString();
  weekEnd: string = endOfWeek(this.today, { weekStartsOn: 1 }).toISOString();

  streaks: DayStreak[] = [];
  placeholdersLength: number = 0;

  cl$ = combineLatest({
    app: this.store.pipe(select(selectLoadApps)),
    configs: this.store.pipe(select(selectConfigs)),
    streaks: this.store.pipe(select(selectStreaks)),
  }).pipe(
    map(({ app, configs, streaks }) => ({ app, configs, streaks }))
  );

  // signals
  todaySecondsRead = signal(0);
  dailyTargetSeconds = signal(0);

  percentage = computed(() => {
    const _perc = this.todaySecondsRead() / this.dailyTargetSeconds() * 100;
    return _perc > 100 ? 100 : _perc;
  });

  constructor() {
    this.cl$.pipe(takeUntilDestroyed()).subscribe((action: any) => {
      this.dailyTargetSeconds.set(action.configs?.result?.dailyTargetSeconds || 0);
      this.todaySecondsRead.set(action.app?.result?.todaySecondsRead || 0);
    });

    // totals come from the database, so reload them whenever the data changes
    this.actions$.pipe(
      ofType(
        SessionActions.addSessionSuccess,
        SessionActions.updateSessionSuccess,
        SessionActions.deleteSessionSuccess,
        BookActions.addBookSuccess,
        BookActions.deleteBookSuccess,
      ),
      takeUntilDestroyed(),
    ).subscribe(() => this.loadStats());
  }

  ngOnInit() {
    this.store.dispatch(AppActions.loadConfigs());
    this.loadStats();
  }

  private loadStats() {
    const today = format(new Date(), 'yyyy-MM-dd');
    this.store.dispatch(SessionActions.loadStreaks({ start_date: this.weekStart, end_date: this.weekEnd }));
    this.store.dispatch(AppActions.loadApps({ params: { fromDate: today, toDate: today } }));
  }

  /* ----------- UTILS ---- */
  /**
   * Get week of year
   * 
   * @param date Date
   * @returns DayStreak[]
   */
  getWeekOfYear(date: Date = new Date()): DayStreak[] {
    const startOfWeek = new Date(date);
    const day = startOfWeek.getDay(); // 0 (Sun) - 6 (Sat)
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);

    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    return Array.from({ length: 7 }, (_, i) => {
      const current = new Date(startOfWeek);
      current.setDate(startOfWeek.getDate() + i);

      return {
        date: current.toDateString(),
        dayName: dayNames[i],
        percentage: 0,
        achieved: false,
        seconds_read: 0,
        target_seconds: 0,
      } satisfies DayStreak;
    });
  }

}
