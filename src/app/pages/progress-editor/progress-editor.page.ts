import { CommonModule, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal, ViewChild, WritableSignal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { Toast } from '@capacitor/toast';
import { AlertController, IonicModule, IonModal, NavController } from '@ionic/angular';
import { NoteCardComponent } from 'src/app/components/notes/note-card.component';
import { NoteEditorComponent } from 'src/app/components/notes/note-editor.component';
import { NoteWithProgress } from 'src/app/models/note.model';
import { SessionResponse } from 'src/app/models/session.model';
import { SessionService } from 'src/app/services/session.service';
import { formatDuration } from 'src/app/utils/duration';
import { MatSelectChange, MatSelectModule } from '@angular/material/select';
import { BookListFilter } from 'src/app/models/book.models';
import { combineLatest, firstValueFrom, map } from 'rxjs';
import { select, Store } from '@ngrx/store';
import { selectUnfinishedBooks } from 'src/app/states/selectors/book.selectors';
import { BookActions } from 'src/app/states/actions/book.actions';
import { Book, Session } from 'src/app/db/models/book.model';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { add, addSeconds, format, parseISO, subSeconds } from 'date-fns';
import { toLocalDate } from 'src/app/utils/dates';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { getInitials } from 'src/app/utils/helpers';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { selectConfigs } from 'src/app/states/selectors/app.selectors';
import { Actions, ofType } from '@ngrx/effects';
import { NoteService } from 'src/app/services/note.service';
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
    NoteCardComponent,
    NoteEditorComponent,
  ]
})
export class ProgressEditorPage implements OnInit {

  @ViewChild('selectDateModal') selectDateModal!: IonModal;

  store = inject(Store);
  navCtrl = inject(NavController);
  route = inject(ActivatedRoute);
  actions$ = inject(Actions);
  private notes = inject(NoteService);
  private sessions = inject(SessionService);
  private alertCtrl = inject(AlertController);
  readonly duration = formatDuration;

  /** The log being edited, as saved */
  readonly log = signal<SessionResponse | null>(null);
  readonly thoughts = signal<NoteWithProgress[]>([]);
  readonly thoughtEditor = signal<{ note: NoteWithProgress | null } | null>(null);
  readonly saving = signal(false);

  getInitial = getInitials;
  showToolbarShadow: WritableSignal<boolean> = signal(false);
  selectedDate: string = this.toPickerValue(new Date()); // local time, as ion-datetime expects
  selectedBook: Book | null = null;

  form: FormGroup = new FormGroup({
    book: new FormControl<number | null>(null, [Validators.required]),
    from_page: new FormControl<number | null>(null, [Validators.required]),
    to_page: new FormControl<number | null>(null, [Validators.required]),
    seconds_read: new FormControl<number | null>(null, [Validators.required]),
    seconds_readUnit: new FormControl<string>('minutes', [Validators.required]),
    note: new FormControl<string>(''),
  }, { validators: this.to_pageValidator });

  sessionId: string | null = this.route.snapshot.paramMap.get('sessionId');
  today = toLocalDate();
  filter: BookListFilter = {
    limit: 6,
    offset: 0,
  };

  cl$ = combineLatest({
    books: this.store.pipe(select(selectUnfinishedBooks)),
    configs: this.store.pipe(select(selectConfigs)),
  }).pipe(
    map(({ books, configs }) => ({ books, configs }))
  );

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
    const log = await this.sessions.getSessionById(this.sessionId!);
    if (!log?.book) return;
    this.log.set(log);
    this.form.patchValue({
      from_page: log.from_page,
      to_page: log.to_page,
      seconds_read: log.seconds_read / 60,
      book: log.book.id,
    });
    this.selectedDate = this.getEndTime(log);
    await this.loadThoughts();
  }

  async loadThoughts() {
    if (this.sessionId) this.thoughts.set(await this.notes.list({ session_id: this.sessionId }));
  }

  pagesPerHour(log: SessionResponse): number | null {
    if (log.seconds_read < 60) return null;
    return Math.round((log.to_page - log.from_page + 1) / (log.seconds_read / 3600));
  }

  /** The book of the log being edited, or the one chosen for a new log */
  currentBook(books: Book[]): Book | null | undefined {
    return this.log()?.book ?? this.getSelectedBook(books);
  }

  async deleteLog() {
    const log = this.log();
    if (!log) return;
    const alert = await this.alertCtrl.create({
      header: 'Delete this log?',
      message: this.thoughts().length ? 'Its thoughts are deleted too. This cannot be undone.' : 'This cannot be undone.',
      buttons: [{ text: 'Cancel', role: 'cancel' }, { text: 'Delete', role: 'destructive' }],
    });
    await alert.present();
    if ((await alert.onDidDismiss()).role !== 'destructive') return;
    this.store.dispatch(SessionActions.deleteSession({
      id: log.id,
      seconds_read: log.seconds_read,
      date: format(log.start_time, 'yyyy-MM-dd'),
    }));
    this.navCtrl.back();
  }

  private toPickerValue(date: Date): string {
    return format(date, "yyyy-MM-dd'T'HH:mm:ss");
  }

  // Derived from start_time: older sessions may have end_time saved without a timezone
  private getEndTime(session: Session): string {
    return this.toPickerValue(addSeconds(new Date(session.start_time), session.seconds_read));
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
    const { configs } = await firstValueFrom(this.cl$);
    const log = this.log();
    const dailyTargetSeconds = configs.result.dailyTargetSeconds || 0;

    const seconds_read = (this.form.value.seconds_readUnit == 'minutes')
      ? this.form.value.seconds_read * 60
      : this.form.value.seconds_read * 60 * 60;

    const hasTime = /T\d{2}:\d{2}:\d{2}/.test(this.selectedDate);
    const now = new Date();
    const end_time = hasTime
      ? new Date(this.selectedDate)
      : add(parseISO(this.selectedDate), { hours: now.getHours(), minutes: now.getMinutes() });
    const start_time = subSeconds(end_time, seconds_read);

    if (this.sessionId) {
      // update
      let payload = {
        from_page: this.form.value.from_page,
        to_page: this.form.value.to_page,
        seconds_read: seconds_read,
        end_time: end_time.toISOString(),
        start_time: start_time.toISOString(),
      }

      // audiobook position follows the duration, counted from where this session started
      if (log?.book?.format == 'audiobook') {
        payload = {
          ...payload,
          from_page: log.from_page,
          to_page: log.from_page + seconds_read,
        }
      }

      this.store.dispatch(SessionActions.updateSession({
        id: this.sessionId,
        updates: payload,
        current: log!,
      }));
    } else {
      // create
      let payload = {
        id: crypto.randomUUID(),
        book_id: this.form.value.book,
        from_page: this.form.value.from_page,
        to_page: this.form.value.to_page,
        seconds_read: seconds_read,
        end_time: end_time.toISOString(),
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

      // stay here when the session is refused, so nothing has to be typed again
      if (!(await this.addSession(payload))) return;
    }

    // back to prev page
    this.navCtrl.back();
  }

  /** Save the session and its note. False when the session is refused; the reason is shown as a message. */
  private async addSession(payload: Session): Promise<boolean> {
    if (this.saving()) return false;
    this.saving.set(true);
    try {
      const outcome = firstValueFrom(this.actions$.pipe(
        ofType(SessionActions.addSessionSuccess, SessionActions.addSessionFailure)
      ));
      this.store.dispatch(SessionActions.addSession({ payload }));
      if ((await outcome).type !== SessionActions.addSessionSuccess.type) return false;

      const { note } = this.form.value;
      if (note?.trim()) {
        await this.notes.add({ session_id: payload.id, text: note }).catch(async (error) => {
          console.error('Saving the note failed:', error);
          await Toast.show({ text: 'The progress is saved, but the thought is not. You can add it on the book page.', duration: 'long' });
        });
      }
      return true;
    } finally {
      this.saving.set(false);
    }
  }

  selectDateChange(event: CustomEvent) {
    this.selectedDate = event.detail?.value || this.toPickerValue(new Date());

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
