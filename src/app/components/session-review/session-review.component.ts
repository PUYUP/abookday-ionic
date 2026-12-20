import { Component, EventEmitter, inject, Input, OnInit, Output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Toast } from '@capacitor/toast';
import { IonicModule } from '@ionic/angular';
import { NoteKind } from 'src/app/models/note.model';
import { NoteService } from 'src/app/services/note.service';
import { Actions, ofType } from '@ngrx/effects';
import { Action, ActionCreator, Store } from '@ngrx/store';
import { subSeconds } from 'date-fns';
import { firstValueFrom } from 'rxjs';
import { Book } from 'src/app/db/models/book.model';
import { BOOK_FORMAT_OPTIONS, BookGPTResponse } from 'src/app/models/book.models';
import { BookSearchComponent } from 'src/app/components/book-search/book-search.component';
import { BookCatalogService, FoundBook } from 'src/app/services/book-catalog.service';
import { BookActions } from 'src/app/states/actions/book.actions';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { selectConfigs } from 'src/app/states/selectors/app.selectors';
import { findExactMatch, prepareVoiceSession } from 'src/app/utils/voice-session';

const NEW_BOOK = 'new';

/** Shows what was understood from speech, so the reader can correct it before it is saved. */
@Component({
  selector: 'app-session-review',
  templateUrl: './session-review.component.html',
  standalone: true,
  imports: [IonicModule, ReactiveFormsModule, BookSearchComponent],
})
export class SessionReviewComponent implements OnInit {

  /** null when the AI could not be reached: the reader fills everything in */
  @Input() info: BookGPTResponse | null = null;
  @Input() transcript = '';
  /** Similar titles first, then the other books */
  @Input() books: Book[] = [];
  @Input() similarCount = 0;

  @Output() saved = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  private store = inject(Store);
  private actions$ = inject(Actions);
  private catalog = inject(BookCatalogService);
  private notes = inject(NoteService);

  readonly NEW_BOOK = NEW_BOOK;
  readonly formats = BOOK_FORMAT_OPTIONS;
  readonly saving = signal(false);
  readonly showError = signal(false);

  readonly searching = signal(false);
  private found: FoundBook | null = null;

  form = new FormGroup({
    book: new FormControl<string | null>(null),
    title: new FormControl('', { nonNullable: true }),
    format: new FormControl('paperback', { nonNullable: true }),
    length: new FormControl<number | null>(null), // pages, or hours for an audiobook
    from_page: new FormControl<number | null>(null),
    to_page: new FormControl<number | null>(null),
    minutes: new FormControl<number | null>(null),
    note: new FormControl('', { nonNullable: true }),
    noteKind: new FormControl<NoteKind>('note', { nonNullable: true }),
  });

  ngOnInit() {
    const match = findExactMatch(prepareVoiceSession(this.info).title, this.books);
    const { title, ...session } = prepareVoiceSession(this.info, match);
    // only a title we don't know at all is assumed to be a new book
    const book = match?.id ?? (title && this.similarCount === 0 ? NEW_BOOK : null);
    const note = this.info?.note;
    this.form.patchValue({ ...session, title, book, note: note?.text ?? '', noteKind: note?.kind ?? 'note' });
  }

  get selectedBook(): Book | null {
    return this.books.find(book => book.id === this.form.value.book) ?? null;
  }

  get isNew(): boolean {
    return this.form.value.book === NEW_BOOK;
  }

  get isAudiobook(): boolean {
    return (this.isNew ? this.form.value.format : this.selectedBook?.format) === 'audiobook';
  }

  useFoundBook(book: FoundBook) {
    this.searching.set(false);
    this.found = book;
    this.form.patchValue({ title: book.title });
    if (book.pages && !this.isAudiobook) this.form.patchValue({ length: book.pages });
  }

  /** The start page depends on how far the chosen book has been read. */
  bookChanged() {
    const { from_page, to_page } = prepareVoiceSession(this.info, this.selectedBook);
    this.form.patchValue({ from_page });
    // an end page counted from the start page moves along with it
    if (this.info?.pages_read && !this.info.to_page) this.form.patchValue({ to_page });
  }

  /** Total pages, or seconds for an audiobook */
  private get bookLength(): number {
    if (!this.isNew) return this.selectedBook?.pages ?? 0;
    return Number(this.form.value.length) * (this.isAudiobook ? 3600 : 1);
  }

  get error(): string | null {
    const { book, title, from_page, to_page, minutes } = this.form.getRawValue();
    if (!book) return 'Choose the book you read.';
    if (this.isNew && !title.trim()) return 'Enter the book title.';
    if (!(this.bookLength > 0)) return this.isAudiobook ? 'Enter the audiobook duration.' : 'Enter the total pages of the book.';
    if (!(Number(minutes) > 0)) return 'Enter how long you read.';
    if (this.isAudiobook) {
      return (this.selectedBook?.last_read_page ?? 0) >= this.bookLength ? 'You already finished this audiobook.' : null;
    }
    if (!(Number(from_page) > 0)) return 'Enter the first page you read.';
    if (!(Number(to_page) > 0)) return 'Enter the last page you read.';
    if (Number(to_page) <= Number(from_page)) return 'The last page must be after the first page.';
    if (Number(to_page) > this.bookLength) return `This book has only ${this.bookLength} pages.`;
    return null;
  }

  async save() {
    this.showError.set(true);
    if (this.error || this.saving()) return;

    this.saving.set(true);
    try {
      if (this.isNew && !(await this.createBook())) return;
      const sessionId = await this.createSession();
      if (!sessionId) return;
      await this.createNote(sessionId);
      this.saved.emit();
    } finally {
      this.saving.set(false);
    }
  }

  private async createBook(): Promise<boolean> {
    const { title, format } = this.form.getRawValue();
    const coverId = this.found?.cover_id;
    const payload = {
      id: crypto.randomUUID(),
      title: title.trim(),
      author: this.found?.author ?? null,
      cover: coverId ? await this.catalog.saveCover(coverId) : null,
      format,
      type: 'fiction',
      pages: Math.round(this.bookLength),
      status: 'pending',
      start_date: new Date().toISOString(),
      active: 1,
      private: 0,
      progress_bar_color: '#a7e6ff',
      last_read_page: 0,
    } as unknown as Book;

    const result = await this.run(
      BookActions.addBook({ payload }), BookActions.addBookSuccess, BookActions.addBookFailure
    );
    if (result.type !== BookActions.addBookSuccess.type) return false;

    // if saving the session fails, trying again must not add the book twice
    this.books = [payload, ...this.books];
    this.form.patchValue({ book: payload.id });
    return true;
  }

  private async createSession(): Promise<string | null> {
    const { from_page, to_page, minutes } = this.form.getRawValue();
    const configs = await firstValueFrom(this.store.select(selectConfigs));
    const book = this.selectedBook!;
    const seconds_read = Math.round(Number(minutes) * 60);
    const end_time = new Date();
    const start = book.last_read_page || 0;

    const id = crypto.randomUUID();

    const result = await this.run(
      SessionActions.addSession({
        payload: {
          id,
          book_id: book.id,
          from_page: this.isAudiobook ? start : Number(from_page),
          to_page: this.isAudiobook ? Math.min(start + seconds_read, book.pages) : Number(to_page),
          seconds_read,
          target_seconds: configs.result?.dailyTargetSeconds || 0,
          start_time: subSeconds(end_time, seconds_read).toISOString(),
          end_time: end_time.toISOString(),
        }
      }),
      SessionActions.addSessionSuccess, SessionActions.addSessionFailure
    );
    return result.type === SessionActions.addSessionSuccess.type ? id : null;
  }

  /** The session is already saved here, so a failing note must not make the reader save it again. */
  private async createNote(session_id: string) {
    const { note, noteKind, to_page } = this.form.getRawValue();
    if (!note.trim()) return;
    try {
      await this.notes.add({
        book_id: this.selectedBook!.id,
        session_id,
        kind: noteKind,
        text: note,
        page: this.isAudiobook ? null : Number(to_page),
      });
    } catch (error) {
      console.error('Saving the note failed:', error);
      await Toast.show({ text: 'The session is saved, but the note is not. You can add it on the book page.', duration: 'long' });
    }
  }

  /** Dispatch an action and wait for its outcome. */
  private run(action: Action, success: ActionCreator<string>, failure: ActionCreator<string>): Promise<Action> {
    const outcome = firstValueFrom(this.actions$.pipe(ofType(success, failure))) as Promise<Action>;
    this.store.dispatch(action);
    return outcome;
  }
}
