import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Actions } from '@ngrx/effects';
import { Action } from '@ngrx/store';
import { MockStore } from '@ngrx/store/testing';
import { Subject } from 'rxjs';
import { Book } from 'src/app/db/models/book.model';
import { BookActions } from 'src/app/states/actions/book.actions';
import { SessionActions } from 'src/app/states/actions/session.actions';
import { NoteService } from 'src/app/services/note.service';
import { BookCatalogService } from 'src/app/services/book-catalog.service';
import { appTestingProviders } from 'src/app/testing/providers';
import { SessionReviewComponent } from './session-review.component';

describe('SessionReviewComponent', () => {
  let fixture: ComponentFixture<SessionReviewComponent>;
  let component: SessionReviewComponent;
  let sent: any[];
  let failSession: boolean;
  let saved: number;

  const laskar = { id: 'b1', title: 'Laskar Pelangi', pages: 300, last_read_page: 10, format: 'paperback' } as Book;
  const audio = { id: 'b2', title: 'Bumi', pages: 7200, last_read_page: 7000, format: 'audiobook' } as Book;

  const open = (title: string, transcript: string, books: Book[], similarCount: number, changes = {}) => {
    Object.assign(component, {
      info: { title, from_page: 11, to_page: 15, reading_time_minutes: 20, pages_read: null, note: null, ...changes }, transcript, books, similarCount,
    });
    fixture.detectChanges();
  };
  const types = () => sent.map(action => action.type);

  beforeEach(() => {
    const actions$ = new Subject<Action>();
    sent = [];
    saved = 0;
    failSession = false;
    TestBed.configureTestingModule({
      imports: [SessionReviewComponent],
      providers: [...appTestingProviders(), { provide: Actions, useValue: new Actions(actions$) }],
    });
    spyOn(TestBed.inject(MockStore), 'dispatch').and.callFake(((action: any) => {
      sent.push(action);
      actions$.next(
        action.type === BookActions.addBook.type ? BookActions.addBookSuccess({ result: action.payload })
          : failSession ? SessionActions.addSessionFailure({ error: new Error('x') })
            : SessionActions.addSessionSuccess({ result: action.payload })
      );
    }) as any);
    fixture = TestBed.createComponent(SessionReviewComponent);
    component = fixture.componentInstance;
    component.saved.subscribe(() => saved++);
  });

  it('saves a fully understood session', async () => {
    open('Laskar Pelangi', 'laskar pelangi 11 sampai 15', [laskar], 1);
    await component.save();
    expect(sent[0].payload).toEqual(jasmine.objectContaining({ book_id: 'b1', from_page: 11, to_page: 15, seconds_read: 1200 }));
    expect(saved).toBe(1);
  });

  it('asks for what is missing instead of saving', async () => {
    open('Laskar Pelangi', 'laskar pelangi 20 menit', [laskar], 1, { from_page: null, to_page: null });
    await component.save();
    expect(sent).toEqual([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Enter the last page you read.');
  });

  it('does not choose a book that only shares a word', () => {
    open('Pelangi Senja', 'pelangi senja 11 sampai 15', [laskar], 1);
    expect(component.error).toBe('Choose the book you read.');
  });

  it('adds an unknown book once, even when saving the session is retried', async () => {
    open('Bumi Manusia', 'bumi manusia 11 sampai 15', [laskar], 0);
    expect(component.error).toBe('Enter the total pages of the book.');
    component.form.patchValue({ length: 500 });
    failSession = true;
    await component.save();
    expect(saved).toBe(0);
    failSession = false;
    await component.save();
    expect(types()).toEqual([BookActions.addBook.type, SessionActions.addSession.type, SessionActions.addSession.type]);
    expect(sent[2].payload.book_id).toBe(sent[0].payload.id);
    expect(saved).toBe(1);
  });

  it('keeps an audiobook session within its duration', async () => {
    open('Bumi', 'bumi 20 menit', [audio], 1);
    await component.save();
    expect(sent[0].payload).toEqual(jasmine.objectContaining({ from_page: 7000, to_page: 7200 }));
  });

  it('uses the details of a found book for the new book', async () => {
    spyOn(TestBed.inject(BookCatalogService), 'saveCover').and.resolveTo('cover-key');
    open('Laskar Pelangi', 'laskar pelangi 11 sampai 15', [], 0);
    component.useFoundBook({ title: 'Laskar Pelangi', author: 'Andrea Hirata', year: 2005, pages: 529, cover_id: 7 });
    await component.save();
    expect(sent[0].payload).toEqual(jasmine.objectContaining({ author: 'Andrea Hirata', pages: 529, cover: 'cover-key' }));
    expect(saved).toBe(1);
  });

  it('saves what was said about the book as a note of the session', async () => {
    const add = jasmine.createSpy('add').and.resolveTo({});
    Object.assign(TestBed.inject(NoteService), { add });
    open('Laskar Pelangi', 'x', [laskar], 1, { note: { kind: 'quote', text: 'Bermimpilah' } });
    await component.save();
    expect(add).toHaveBeenCalledOnceWith({ book_id: 'b1', session_id: sent[0].payload.id, kind: 'quote', text: 'Bermimpilah', page: 15 });
  });

  it('does not ask to save the session again when only the note fails', async () => {
    Object.assign(TestBed.inject(NoteService), { add: async () => { throw new Error('x'); } });
    open('Laskar Pelangi', 'x', [laskar], 1, { note: { kind: 'note', text: 'Bagus' } });
    await component.save();
    expect(saved).toBe(1);
  });
});
