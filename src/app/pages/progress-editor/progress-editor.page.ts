import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal, ViewChild, WritableSignal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { IonicModule, IonModal, NavController } from '@ionic/angular';
import { MatSelectChange, MatSelectModule } from '@angular/material/select';
import { BookListFilter } from 'src/app/models/book.models';
import { combineLatest, firstValueFrom, map } from 'rxjs';
import { select, Store } from '@ngrx/store';
import { selectUnfinishedBooks } from 'src/app/states/selectors/book.selectors';
import { BookActions } from 'src/app/states/actions/book.actions';
import { Book } from 'src/app/db/models/book.model';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { add, subSeconds } from 'date-fns';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { getInitials } from 'src/app/utils/helpers';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { selectConfigs } from 'src/app/states/selectors/app.selectors';
import { selectCurrentSession } from 'src/app/states/selectors/session.selectors';
import { Actions } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AppActions } from 'src/app/states/actions/app.actions';

@Component({
  selector: 'app-progress-editor',
  templateUrl: './progress-editor.page.html',
  styleUrls: ['./progress-editor.page.scss'],
  standalone: true,
  imports: [
    IonicModule,
    CommonModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
    MatSelectModule,
    FloorPipe,
    DecimalPipe,
    GetTextColorPipe,
  ]
})
export class ProgressEditorPage implements OnInit {

  @ViewChild('selectDateModal') selectDateModal!: IonModal;

  store = inject(Store);
  navCtrl = inject(NavController);
  route = inject(ActivatedRoute);
  actions$ = inject(Actions);

  getInitial = getInitials;
  showToolbarShadow: WritableSignal<boolean> = signal(false);
  selectedDate: string = new Date().toISOString();
  selectedBook: Book | null = null;

  form: FormGroup = new FormGroup({
    book: new FormControl<number | null>(null, [Validators.required]),
    from_page: new FormControl<number | null>(null, [Validators.required]),
    to_page: new FormControl<number | null>(null, [Validators.required]),
    seconds_read: new FormControl<number | null>(null, [Validators.required]),
    seconds_readUnit: new FormControl<string>('minutes', [Validators.required]),
  }, { validators: this.to_pageValidator });

  sessionId: string | null = this.route.snapshot.paramMap.get('sessionId');
  today = new Date().toISOString().substring(0, 10);
  filter: BookListFilter = {
    limit: 6,
    offset: 0,
  };

  cl$ = combineLatest({
    books: this.store.pipe(select(selectUnfinishedBooks)),
    configs: this.store.pipe(select(selectConfigs)),
    session: this.store.pipe(select(selectCurrentSession(this.sessionId!)))
  }).pipe(
    map(({ books, configs, session }) => ({ books, configs, session }))
  );

  constructor() {
    this.actions$.pipe(takeUntilDestroyed()).subscribe(action => {
      if (action.type === SessionActions.loadSessionByIdSuccess.type) {
        this.form.patchValue({
          from_page: action.result.from_page,
          to_page: action.result.to_page,
          seconds_read: action.result.seconds_read / 60,
          book: action.result.book.id,
        });

        this.selectedDate = action.result.start_time;
      }
    });
  }

  ngOnInit() {
    this.store.dispatch(BookActions.loadUnfinishedBooks({ params: this.filter }));
    this.store.dispatch(AppActions.loadConfigs());

    // date from url params
    const dateComing = this.route.snapshot.queryParamMap.get('date');
    if (dateComing) {
      this.selectedDate = dateComing;
    }

    this.form.get('from_page')?.valueChanges.subscribe(() => this.validateToPage());
    this.form.get('to_page')?.valueChanges.subscribe(() => this.validateToPage());

    if (this.sessionId) {
      this.setFormValue();
    }
  }

  ionViewDidEnter() {
    this.showToolbarShadow.set(true);
  }

  ngOnDestroy() {
    this.showToolbarShadow.set(false);
  }

  async setFormValue() {
    const { session } = await firstValueFrom(this.cl$);
    if (!session) {
      if (this.sessionId) {
        this.store.dispatch(SessionActions.loadSessionById({ id: this.sessionId }));
      }
    } else {
      this.form.patchValue({
        from_page: session.from_page,
        to_page: session.to_page,
        seconds_read: session.seconds_read / 60,
        book: session.book.id,
      });

      this.selectedDate = session.start_time;
    }
  }

  getSelectedBook(books: Book[]) {
    if (this.form.value.book) {
      return books.find(c => c.id === this.form.value.book);
    }
    return null;
  }

  bookSelected(event: MatSelectChange, books: Book[]) {
    this.form.patchValue({ book: event.value });
    this.selectedBook = this.getSelectedBook(books) as Book | null;

    if (this.selectedBook) {
      const last_read_page = this.selectedBook.last_read_page;

      if (this.selectedBook.format == 'audiobook') {
        this.form.patchValue({ from_page: 0 });
        this.form.patchValue({ to_page: 0 });
        return;
      }

      if (last_read_page > 0) {
        this.form.patchValue({ from_page: last_read_page + 1 });
      } else {
        this.form.patchValue({ from_page: 1 });
      }
    }
  }

  async onSubmit() {
    const { configs, session } = await firstValueFrom(this.cl$);
    const dailyTargetSeconds = configs.result.dailyTargetSeconds || 0;

    const seconds_read = (this.form.value.seconds_readUnit == 'minutes')
      ? this.form.value.seconds_read * 60
      : this.form.value.seconds_read * 60 * 60;

    const hasTime = /T\d{2}:\d{2}:\d{2}/.test(this.selectedDate);

    // add time to date
    if (!hasTime) {
      const now = new Date();
      this.selectedDate = add(new Date(this.selectedDate), {
        hours: now.getHours(),
        minutes: now.getMinutes(),
      }).toISOString();
    }

    const start_time = subSeconds(this.selectedDate, seconds_read);

    if (this.sessionId) {
      // update
      let payload = {
        from_page: this.form.value.from_page,
        to_page: this.form.value.to_page,
        seconds_read: seconds_read,
        end_time: this.selectedDate.toString(),
        start_time: start_time.toISOString(),
      }

      // audiobook position follows the duration, counted from where this session started
      if (session?.book?.format == 'audiobook') {
        payload = {
          ...payload,
          from_page: session.from_page,
          to_page: session.from_page + seconds_read,
        }
      }

      this.store.dispatch(SessionActions.updateSession({
        id: this.sessionId,
        updates: payload,
        current: session!,
      }));
    } else {
      // create
      let payload = {
        id: crypto.randomUUID(),
        book_id: this.form.value.book,
        from_page: this.form.value.from_page,
        to_page: this.form.value.to_page,
        seconds_read: seconds_read,
        end_time: this.selectedDate.toString(),
        start_time: start_time.toISOString(),
        target_seconds: dailyTargetSeconds,
      }

      if (this.selectedBook?.format == 'audiobook') {
        payload = {
          ...payload,
          from_page: this.selectedBook.last_read_page,
          to_page: this.selectedBook.last_read_page + seconds_read,
        }
      }

      this.store.dispatch(SessionActions.addSession({ payload: payload }));
    }

    // back to prev page
    this.navCtrl.back();
  }

  /**
   * Select date dismissed
   */
  onSelectDateDismiss(event: CustomEvent) {
    console.log(this.selectedDate);
  }

  selectDateChange(event: CustomEvent) {
    this.selectedDate = event.detail?.value || new Date().toISOString();

    if (event.target) {
      // @ts-ignore
      const classList = event.target.classList;

      if (classList.contains('show-month-and-year') || classList.contains('month-year-picker-open')) {
        return;
      }
    }

    this.selectDateModal.dismiss();
  }

  validateToPage() {
    const from_page = this.form.get('from_page')?.value;
    const to_page = this.form.get('to_page')?.value;
    const to_pageCtrl = this.form.get('to_page');

    if (from_page !== null && to_page !== null && to_page < from_page) {
      to_pageCtrl?.setErrors({ to_pageLessThanFromPage: true });
    } else {
      const errors = { ...to_pageCtrl?.errors };
      delete errors['to_pageLessThanFromPage'];
      to_pageCtrl?.setErrors(Object.keys(errors).length ? errors : null);
    }
  }

  to_pageValidator(group: AbstractControl): ValidationErrors | null {
    const from_page = group.get('from_page')?.value;
    const to_page = group.get('to_page')?.value;

    if (from_page !== null && to_page !== null && to_page < from_page) {
      return { to_pageLessThanFromPage: true };
    }
    return null;
  }

}
