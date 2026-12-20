import { CommonModule, DecimalPipe, JsonPipe } from '@angular/common';
import { Component, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { SocialLogin } from '@capgo/capacitor-social-login';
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
import { Share } from '@capacitor/share';
import { Toast } from '@capacitor/toast';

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
  router = inject(Router);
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
  isLoggedIn: WritableSignal<boolean> = signal(false);
  loginLoading: WritableSignal<boolean> = signal(false);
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

        this.user.set(action.result.data);
      }

      // update profile success
      if (action.type === AppActions.updateProfileSuccess.type) {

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

  /**
     * Login handler
     */
  async login() {
    try {
      const googleResult = await SocialLogin.login({
        provider: 'google',
        options: {}
      });

      if (googleResult && googleResult.result) {
        const { result } = googleResult;
        if (result.responseType === 'online') {
          if (result.idToken) {
            await this.handleSignInWithGoogle(result.idToken);
          } else {
            console.warn('Google online login returned without idToken');
          }
        }
      }
    } catch (error) {
      console.error('googleResult', error);
    }
  }

  /**
   * Sign in with Supabase using Google idToken
   */
  async handleSignInWithGoogle(idToken: string) {
    const { data, error } = await this.supabaseService.client.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });

    if (data && data.user) {
      this.isLoggedIn.set(true);
      this.loginLoading.set(false);
      this.store.dispatch(AppActions.loadProfile({ userId: data.user.id }));
      this.router.navigate(['/u', data.user.id], { replaceUrl: true });
    }

    if (error) {
      console.error('error', error);
      this.loginLoading.set(false);
    }
  }

  /**
   * Share profile
   */
  async shareProfile() {
    const user = this.user();
    if (!user || !this.userId) return;
    const title = `${user.display_name}'s profile on A Book Day`;
    const url = `${window.location.origin}/u/${this.userId}`;

    const text = `${title} - ${url}`;
    try {
      // not every browser can share, for example Firefox on a computer
      if ((await Share.canShare()).value) {
        await Share.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      await Toast.show({ text: 'Link copied', duration: 'short' });
    } catch (error: any) {
      // closing the share sheet is reported as an error
      if (error?.name !== 'AbortError' && !/cancel/i.test(error?.message ?? '')) console.error('Sharing failed:', error);
    }

  }

}
