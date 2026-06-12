import { AsyncPipe, CommonModule, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { StreakDay } from 'src/app/models/book.models';
import * as ProgressBar from 'progressbar.js';
import { format } from 'date-fns';
import { RouterModule } from '@angular/router';
import { combineLatest, map } from 'rxjs';
import { select, Store } from '@ngrx/store';
import { selectConfigs, selectLoadApps } from 'src/app/states/selectors/app.selectors';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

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
  ]
})
export class StreakComponent implements OnInit {

  readonly SLOT_H = 68;   // tinggi satu digit-cell (px) — harus sama dengan CSS
  readonly DURATION = 440;  // durasi animasi (ms)
  readonly MAX_DELAY = 80;  // stagger acak antar digit (ms)

  currentValue = 500;
  isAnimating = false;

  streaks: StreakDay[] = [];
  placeholdersLength: number = 0;

  store = inject(Store);

  cl$ = combineLatest({
    app: this.store.pipe(select(selectLoadApps)),
    configs: this.store.pipe(select(selectConfigs)),
  }).pipe(
    map(({ app, configs }) => ({ app, configs }))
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
      this.dailyTargetSeconds
        .set(action.configs?.result?.dailyTargetSeconds || 0);
      this.todaySecondsRead.set(action.app?.result?.todaySecondsRead || 0);
    });
  }

  ngOnInit() {
    const week = this.getWeekOfYear();
    this.streaks = this.simulateApiData(week);
    console.log(this.streaks)
  }

  ngAfterViewInit() {
    // Gunakan setTimeout agar Angular selesai render DOM terlebih dahulu
    setTimeout(() => {
      this.streaks.forEach(streak => {
        const el = document.querySelector(`#circle-progress-${streak.day}`) as HTMLElement;
        if (!el) return; // skip jika elemen tidak ada

        const isFailed = el.classList.contains('failed');

        const bar = new ProgressBar.Circle(el, {
          color: isFailed ? '#e72121ff' : '#f49a13ff',
          strokeWidth: 6,
          trailWidth: 6,
          trailColor: isFailed ? '#f86a6aff' : '#f9cd8cff',
          easing: 'easeInOut',
          duration: 800,
          text: {
            value: `${streak.progress}`,
            style: {
              color: '#333',
              position: 'absolute',
              top: '50%',
              left: '50%',
              padding: 0,
              margin: 0,
              transform: 'translate(-50%, -50%)',
              fontSize: '12px',
            }
          },
        });

        // WAJIB: set atau animate value-nya (0.0 - 1.0)
        bar.animate(streak.progress / 100);
      });
    }, 0); // 0ms cukup — tunggu satu render cycle Angular
  }

  /* ----------- UTILS ---- */
  /**
   * Get week of year
   * 
   * @param date Date
   * @returns StreakDay[]
   */
  getWeekOfYear(date: Date = new Date()): StreakDay[] {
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
        date: current,
        day: format(current, 'yyyy-MM-dd'),
        dayName: dayNames[i],
        progress: 0,
        completed: false,
        secondsRead: 0,
      } satisfies StreakDay;
    });
  }

  /**
   * Simulations
   */
  simulateApiData(days: StreakDay[]): StreakDay[] {
    const today = new Date();

    // Gunakan UTC methods agar konsisten
    const todayMidnight = Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate()
    );

    const normalize = (d: Date) => Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate()
    );

    const pastDays = days.filter(day => normalize(day.date) < todayMidnight);
    const futureDays = days.filter(day => normalize(day.date) > todayMidnight);

    const shuffled = [...pastDays].sort(() => Math.random() - 0.5);
    const statusMap = new Map<number, { progress: number; completed: boolean }>();

    // 2 completed
    shuffled.slice(0, 2).forEach(day => {
      statusMap.set(normalize(day.date), { progress: 100, completed: true });
    });

    // 1 failed
    shuffled.slice(2, 3).forEach(day => {
      const progress = Math.floor(Math.random() * 60) + 10; // 10 - 69
      statusMap.set(normalize(day.date), { progress, completed: false });
    });

    // Remaining past days
    shuffled.slice(3).forEach(day => {
      statusMap.set(normalize(day.date), { progress: 0, completed: false });
    });

    return days.map(day => {
      const dayTime = normalize(day.date);
      const isToday = dayTime === todayMidnight;
      const isFuture = futureDays.some(f => normalize(f.date) === dayTime);

      if (isToday) {
        const progress = Math.floor(Math.random() * 40) + 30; // 30 - 69
        return { ...day, progress, completed: false };
      }

      if (isFuture) {
        return { ...day, progress: 0, completed: false };
      }

      const status = statusMap.get(dayTime);
      return { ...day, ...(status ?? { progress: 0, completed: false }) };
    });
  }

}
