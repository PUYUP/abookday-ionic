
import { AsyncPipe, CommonModule, DecimalPipe } from '@angular/common';
import { Component, inject, Input, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { select, Store } from '@ngrx/store';
import { combineLatest, map, Observable } from 'rxjs';
import { Book } from 'src/app/db/models/book.model';
import { SessionDetail } from 'src/app/models/book.models';
import { SessionListFilter, SessionResponse } from 'src/app/models/session.model';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { selectLoadAll } from 'src/app/states/selectors/book.selectors';
import { selectAllSessions } from 'src/app/states/selectors/session.selectors';
import groupByDate, { getInitials } from 'src/app/utils/helpers';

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
    RouterModule,
    GetTextColorPipe,
  ]
})
export class SessionListComponent implements OnInit {

  @Input() book!: Book;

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
  );

  getInitial = getInitials;

  constructor() {
    this.sessions$ = this.store.pipe(select(selectAllSessions));
  }

  ngOnInit() {
    if (this.book) {
      this.filter = {
        ...this.filter,
        book_id: this.book.id,
      }
    }
    this.store.dispatch(SessionActions.loadSessions({ params: this.filter }));
  }

}
