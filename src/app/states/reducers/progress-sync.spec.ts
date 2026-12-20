import { Book } from 'src/app/db/models/book.model';
import { SessionResponse } from 'src/app/models/session.model';
import { BookActions } from '../actions/book.actions';
import { SessionActions } from '../actions/session.actions';
import { bookReducer, initialState as bookInitial } from './book.reducer';
import { sessionReducer, initialState as sessionInitial } from './session.reducer';

const b1 = { id: 'b1', progress: 80 } as Book;
const b2 = { id: 'b2', progress: 10 } as Book;
const list = (results: any[]) => ({ results, limit: 10, offset: 0, count: results.length });

describe('Progress in the store', () => {
  it('updates the book when one of its sessions is deleted', () => {
    let state = bookReducer(bookInitial, BookActions.loadBooksSuccess({ result: list([b1, b2]) as any }));
    state = bookReducer(state, BookActions.loadBooksGraphSuccess({ result: list([b1, b2]) as any }));

    state = bookReducer(state, SessionActions.deleteSessionSuccess({
      id: 's1', seconds_read: 60, date: '2026-01-01', book: { ...b1, progress: 40 },
    }));

    expect(state.entities['b1']?.progress).toBe(40);
    expect(state.loadGraph.result.results.map((b: any) => b.progress)).toEqual([40, 10]);
  });

  it('keeps the graph intact when the session belongs to a book outside it', () => {
    const start = bookReducer(bookInitial, BookActions.loadBooksGraphSuccess({ result: list([b2]) as any }));
    const state = bookReducer(start, SessionActions.addSessionSuccess({ result: { id: 's1', book: b1 } as SessionResponse }));
    expect(state.loadGraph.result.results).toEqual([b2]);
  });

  it('removes the sessions of a deleted book', () => {
    const sessions = [
      { id: 's1', book_id: 'b1', end_time: '2026-01-01' },
      { id: 's2', book_id: 'b2', end_time: '2026-01-02' },
    ];
    let state = sessionReducer(sessionInitial, SessionActions.loadSessionsSuccess({ result: list(sessions) as any }));
    state = sessionReducer(state, SessionActions.loadSessionsCalendarSuccess({ result: list(sessions) as any }));

    state = sessionReducer(state, BookActions.deleteBookSuccess({ id: 'b1' }));

    expect(state.ids).toEqual(['s2']);
    expect(state.calendarSessions.result.results.map(s => s.id)).toEqual(['s2']);
  });
});
