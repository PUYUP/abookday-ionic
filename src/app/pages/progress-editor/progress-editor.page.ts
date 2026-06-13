import { CommonModule, DecimalPipe, JsonPipe } from '@angular/common';
import { Component, inject, OnInit, signal, ViewChild, WritableSignal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { IonicModule, IonModal, NavController } from '@ionic/angular';
import { MatSelectChange, MatSelectModule } from '@angular/material/select';
import { BookListFilter } from 'src/app/models/book.models';
import { combineLatest, firstValueFrom, map, take } from 'rxjs';
import { select, Store } from '@ngrx/store';
import { selectBooksGraph } from 'src/app/states/selectors/book.selectors';
import { BookActions } from 'src/app/states/actions/book.actions';
import { Book } from 'src/app/db/models/book.model';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { add, addHours, subSeconds } from 'date-fns';
import { FloorPipe } from 'src/app/pipes/floor.pipe';
import { getInitials } from 'src/app/utils/helpers';
import { GetTextColorPipe } from 'src/app/pipes/get-text-color-pipe';
import { selectConfigs } from 'src/app/states/selectors/app.selectors';
import { selectCurrentSession } from 'src/app/states/selectors/session.selectors';
import { Actions } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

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
    JsonPipe,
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

  form: FormGroup = new FormGroup({
    book: new FormControl<number | null>(null, [Validators.required]),
    fromPage: new FormControl<number | null>(null, [Validators.required]),
    toPage: new FormControl<number | null>(null, [Validators.required]),
    secondsRead: new FormControl<number | null>(null, [Validators.required]),
    secondsReadUnit: new FormControl<string>('minutes', [Validators.required]),
  }, { validators: this.toPageValidator });

  sessionId: string | null = this.route.snapshot.paramMap.get('sessionId');
  today = new Date().toISOString().substring(0, 10);
  filter: BookListFilter = {
    limit: 6,
    offset: 0,
  };

  cl$ = combineLatest({
    graph: this.store.pipe(select(selectBooksGraph)),
    configs: this.store.pipe(select(selectConfigs)),
    session: this.store.pipe(select(selectCurrentSession(this.sessionId!)))
  }).pipe(
    map(({ graph, configs, session }) => ({ graph, configs, session }))
  );

  constructor() {
    this.actions$.pipe(takeUntilDestroyed()).subscribe(action => {
      if (action.type === SessionActions.loadSessionByIdSuccess.type) {
        this.form.patchValue({
          fromPage: action.result.fromPage,
          toPage: action.result.toPage,
          secondsRead: action.result.secondsRead / 60,
          book: action.result.book.id,
        });

        this.selectedDate = action.result.startTime;
      }
    });
  }

  ngOnInit() {
    this.store.dispatch(BookActions.loadBooksGraph({ params: this.filter }));

    // date from url params
    const dateComing = this.route.snapshot.queryParamMap.get('date');
    if (dateComing) {
      this.selectedDate = dateComing;
    }

    this.form.get('fromPage')?.valueChanges.subscribe(() => this.validateToPage());
    this.form.get('toPage')?.valueChanges.subscribe(() => this.validateToPage());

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
      this.store.dispatch(SessionActions.loadSessionById({ id: Number(this.sessionId) }));
    } else {
      this.form.patchValue({
        fromPage: session.fromPage,
        toPage: session.toPage,
        secondsRead: session.secondsRead / 60,
        book: session.book.id,
      });

      this.selectedDate = session.startTime;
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
    const selectedBook = this.getSelectedBook(books);

    if (selectedBook) {
      const lastReadPage = selectedBook.lastReadPage;
      if (lastReadPage > 0) {
        this.form.patchValue({ fromPage: lastReadPage + 1 });
      } else {
        this.form.patchValue({ fromPage: 1 });
      }
    }
  }

  async onSubmit() {
    const { configs, session } = await firstValueFrom(this.cl$);
    const dailyTargetSeconds = configs.result.dailyTargetSeconds || 0;

    const secondsRead = (this.form.value.secondsReadUnit == 'minutes')
      ? this.form.value.secondsRead * 60
      : this.form.value.secondsRead * 60 * 60;

    const hasTime = /T\d{2}:\d{2}:\d{2}/.test(this.selectedDate);

    // add time to date
    if (!hasTime) {
      const now = new Date();
      this.selectedDate = add(new Date(this.selectedDate), {
        hours: now.getHours(),
        minutes: now.getMinutes(),
      }).toISOString();
    }

    const startTime = subSeconds(this.selectedDate, secondsRead);

    if (this.sessionId) {
      // update
      const payload = {
        fromPage: this.form.value.fromPage,
        toPage: this.form.value.toPage,
        secondsRead: secondsRead,
        endTime: this.selectedDate.toString(),
        startTime: startTime.toISOString(),
      }

      this.store.dispatch(SessionActions.updateSession({
        id: Number(this.sessionId),
        updates: payload,
        current: session!,
      }));
    } else {
      // create
      const payload = {
        book: this.form.value.book,
        fromPage: this.form.value.fromPage,
        toPage: this.form.value.toPage,
        secondsRead: secondsRead,
        endTime: this.selectedDate.toString(),
        startTime: startTime.toISOString(),
        targetSeconds: dailyTargetSeconds,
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
    const fromPage = this.form.get('fromPage')?.value;
    const toPage = this.form.get('toPage')?.value;
    const toPageCtrl = this.form.get('toPage');

    if (fromPage !== null && toPage !== null && toPage < fromPage) {
      toPageCtrl?.setErrors({ toPageLessThanFromPage: true });
    } else {
      const errors = { ...toPageCtrl?.errors };
      delete errors['toPageLessThanFromPage'];
      toPageCtrl?.setErrors(Object.keys(errors).length ? errors : null);
    }
  }

  toPageValidator(group: AbstractControl): ValidationErrors | null {
    const fromPage = group.get('fromPage')?.value;
    const toPage = group.get('toPage')?.value;

    if (fromPage !== null && toPage !== null && toPage < fromPage) {
      return { toPageLessThanFromPage: true };
    }
    return null;
  }

}
