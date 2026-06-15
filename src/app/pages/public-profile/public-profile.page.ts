import { CommonModule, DecimalPipe, JsonPipe } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { AlertButton, AlertInput, IonicModule } from '@ionic/angular';
import { Actions } from '@ngrx/effects';
import { select, Store } from '@ngrx/store';
import { endOfWeek, startOfWeek } from 'date-fns';
import { combineLatest, map } from 'rxjs';
import { PublicBookGraphComponent } from 'src/app/components/public-book-graph/public-book-graph.component';
import { PublicCalendarComponent } from 'src/app/components/public-calendar/public-calendar.component';
import { BookListFilter } from 'src/app/models/book.models';
import { SessionListFilter } from 'src/app/models/session.model';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { SupabaseService } from 'src/app/services/supabase.service';
import { AppActions } from 'src/app/states/actions/app.actions';
import { BookActions } from 'src/app/states/actions/book.actions';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { selectProfile, selectPublicStats } from 'src/app/states/selectors/app.selectors';
import { selectPublicBooks, selectPublicGraph } from 'src/app/states/selectors/book.selectors';
import { selectPublicSessions } from 'src/app/states/selectors/session.selectors';
import groupByDate, { getInitials } from 'src/app/utils/helpers';

@Component({
  selector: 'app-public-profile',
  templateUrl: './public-profile.page.html',
  styleUrls: ['./public-profile.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
    PublicBookGraphComponent,
    PublicCalendarComponent,
    GetTextColorPipe,
    DecimalPipe,
  ]
})
export class PublicProfilePage implements OnInit {

  store = inject(Store);
  route = inject(ActivatedRoute);
  supabaseService = inject(SupabaseService);
  actions$ = inject(Actions);

  userId: string | null = this.route.snapshot.paramMap.get('userId');

  // book filter
  bookFilter: BookListFilter = {
    limit: 50,
    offset: 0,
  }

  // graph filter
  graphFilter: BookListFilter = {
    limit: 5,
    offset: 0,
  }

  // session filter
  sessionFilter: SessionListFilter = {
    limit: 50,
    offset: 0,
  }

  // user detail
  isLoadingUser: WritableSignal<boolean> = signal(false);
  user: WritableSignal<any> = signal(null);
  showToolbarShadow: WritableSignal<boolean> = signal(false);

  // combine observable
  cl$ = combineLatest({
    books: this.store.pipe(select(selectPublicBooks)),
    graph: this.store.pipe(select(selectPublicGraph)),
    profile: this.store.pipe(select(selectProfile)),
    sessions: this.store.pipe(select(selectPublicSessions)),
    stats: this.store.pipe(select(selectPublicStats)),
  }).pipe(
    map(({ books, graph, profile, sessions, stats }) => ({ books, graph, profile, sessions: groupByDate(sessions.result.results), stats }))
  );

  getInitial = getInitials;

  // profile editor
  public alertButtons: AlertButton[] = [
    {
      text: 'Cancel',
      role: 'cancel',
    },
    {
      text: 'Save',
      role: 'confirm',

    }
  ];
  public alertInputs: AlertInput[] = [
    {
      placeholder: 'Display Name',
      label: 'Display Name',
      name: 'display_name',
      value: '',
    },
    {
      placeholder: 'Username',
      label: 'Username',
      name: 'username',
      value: '',
      attributes: {
        maxlength: 14,
      },
    },
    {
      type: 'textarea',
      label: 'Bio',
      placeholder: 'Bio',
      name: 'bio',
      value: '',
    },
  ];

  today: string = new Date().toISOString();
  weekStart: string = startOfWeek(this.today, { weekStartsOn: 1 }).toISOString();
  weekEnd: string = endOfWeek(this.today, { weekStartsOn: 1 }).toISOString();

  constructor() {
    this.actions$.pipe(takeUntilDestroyed()).subscribe(action => {
      if (action.type === AppActions.loadProfileSuccess.type) {
        this.alertInputs = [
          {
            placeholder: 'Display Name',
            label: 'Display Name',
            name: 'display_name',
            value: action.result.data.display_name,
          },
          {
            placeholder: 'Username',
            label: 'Username',
            name: 'username',
            value: action.result.data.username,
            attributes: {
              maxlength: 14,
            },
          },
          {
            type: 'textarea',
            label: 'Bio',
            placeholder: 'Bio',
            name: 'bio',
            value: action.result.data.bio,
          },
        ];
      }
    });
  }

  async ngOnInit() {
    this.userId = this.route.snapshot.paramMap.get('userId');

    if (this.userId) {
      this.store.dispatch(AppActions.loadProfile({ userId: this.userId }));
      this.store.dispatch(AppActions.loadPublicStats({
        params: {
          userId: this.userId,
          fromDate: this.weekStart,
          toDate: this.weekEnd
        }
      }));

      const user = await this.supabaseService.getUser();
      this.user.set(user);
    }
  }

  ngAfterViewInit() {
    if (this.userId) {
      this.store.dispatch(BookActions.publicLoadBooks({ userId: this.userId, params: this.bookFilter }));
      this.store.dispatch(BookActions.publicLoadBooksGraph({ userId: this.userId, params: this.bookFilter }));
      this.store.dispatch(SessionActions.publicLoadSessions({ userId: this.userId, params: this.sessionFilter }))
    }
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

  async onSave(event: any) {
    const values = event.detail.data?.values;
    if (!this.userId) return;
    this.store.dispatch(AppActions.updateProfile({ id: this.userId, payload: values }));
  }

}
