
import { AsyncPipe, CommonModule, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { combineLatest, map, Observable } from 'rxjs';
import { SessionDetail } from 'src/app/models/book.models';
import { SessionListFilter, SessionResponse } from 'src/app/models/session.model';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { selectLoadAll } from 'src/app/states/selectors/book.selectors';
import { selectAllSessions } from 'src/app/states/selectors/session.selectors';
import groupByDate from 'src/app/utils/helpers';

@Component({
  selector: 'app-session-list',
  templateUrl: './session-list.component.html',
  styleUrls: ['./session-list.component.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    AsyncPipe,
    DecimalPipe,
  ]
})
export class SessionListComponent implements OnInit {

  store = inject(Store);
  filter: SessionListFilter = {
    limit: 25,
    offset: 0,
  }

  sessions$ = new Observable<SessionResponse[] | []>;

  cl$ = combineLatest({
    sessions: this.store.pipe(select(selectAllSessions)),
    loadAll: this.store.pipe(select(selectLoadAll)),
  }).pipe(
    map(({ sessions, loadAll }) => ({ sessions: groupByDate(sessions), loadAll }))
  )

  books: SessionDetail[] = [
    {
      id: 1,
      title: 'Atomic Habits',
      percentage: 23,
      fromPage: 12,
      toPage: 28,
      startTime: new Date('2026-06-08T07:15:00'),
      endTime: new Date('2026-06-08T07:42:00'),
      secondsRead: 1620,
      coverUrl: 'assets/covers/cover-1.avif',
      barColor: 'tw:bg-red-100',
    },
    {
      id: 2,
      title: 'The Psychology of Money',
      percentage: 10,
      fromPage: 1,
      toPage: 15,
      startTime: new Date('2026-06-08T09:05:00'),
      endTime: new Date('2026-06-08T09:23:00'),
      secondsRead: 1080,
      coverUrl: 'assets/covers/cover-2.avif',
      barColor: 'tw:bg-purple-100',
    },
    {
      id: 3,
      title: 'Deep Work',
      percentage: 24,
      fromPage: 45,
      toPage: 72,
      startTime: new Date('2026-06-08T13:10:00'),
      endTime: new Date('2026-06-08T13:55:00'),
      secondsRead: 2700,
      coverUrl: 'assets/covers/cover-3.avif',
      barColor: 'tw:bg-lime-100',
    },
    {
      id: 4,
      title: 'Harry Potter and the Sorcerer\'s Stone',
      percentage: 99,
      fromPage: 280,
      toPage: 342,
      startTime: new Date('2026-06-08T15:30:00'),
      endTime: new Date('2026-06-08T17:00:00'),
      secondsRead: 5400,
      coverUrl: 'assets/covers/cover-4.avif',
      barColor: 'tw:bg-blue-100',
    },
    {
      id: 5,
      title: 'The Hobbit',
      percentage: 34,
      fromPage: 89,
      toPage: 118,
      startTime: new Date('2026-06-08T20:12:00'),
      endTime: new Date('2026-06-08T20:47:00'),
      secondsRead: 2100,
      coverUrl: 'assets/covers/cover-5.avif',
      barColor: 'tw:bg-pink-100',
    }
  ];

  constructor() {
    this.sessions$ = this.store.pipe(select(selectAllSessions));
  }

  ngOnInit() {
    this.store.dispatch(SessionActions.loadSessions({ params: this.filter }));
  }

}
