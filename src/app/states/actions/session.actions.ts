import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { Book, Session } from 'src/app/db/models/book.model';
import { BookGPTResponse } from 'src/app/models/book.models';
import { SessionListFilter, SessionListResponse, SessionResponse, StreakResult } from 'src/app/models/session.model';

export const SessionActions = createActionGroup({
  source: 'Session',
  events: {
    'Load Sessions': props<{ params: SessionListFilter }>(),
    'Load Sessions Success': props<{ result: SessionListResponse }>(),
    'Load Sessions Failure': props<{ error: unknown }>(),

    'Load Session By Id': props<{ id: string }>(),
    'Load Session By Id Success': props<{ result: SessionResponse }>(),
    'Load Session By Id Failure': props<{ error: unknown }>(),

    'Load Sessions By Book Id': props<{ params: SessionListFilter }>(),
    'Load Sessions By Book Id Success': props<{ result: SessionListResponse }>(),
    'Load Sessions By Book Id Failure': props<{ error: unknown }>(),

    'Load Sessions Calendar': props<{ params: SessionListFilter }>(),
    'Load Sessions Calendar Success': props<{ result: SessionListResponse }>(),
    'Load Sessions Calendar Failure': props<{ error: unknown }>(),

    'Clear Sessions By Book Id': emptyProps(),

    'Add Session': props<{ payload: Session }>(),
    'Add Session Success': props<{ result: SessionResponse }>(),
    'Add Session Failure': props<{ error: Error }>(),

    'Update Session': props<{ id: string, updates: Partial<Session>, current: SessionResponse }>(),
    'Update Session Success': props<{ result: SessionResponse, current: SessionResponse }>(),
    'Update Session Failure': props<{ error: Error }>(),

    'Delete Session': props<{ id: string, seconds_read: number, date: string }>(),
    'Delete Session Success': props<{ id: string, seconds_read: number, date: string, book: Book | null }>(),
    'Delete Session Failure': props<{ error: unknown }>(),

    'Get GPT Book Info': props<{ content: string }>(),
    'Get GPT Book Info Success': props<{ result: BookGPTResponse }>(),
    'Get GPT Book Info Failure': props<{ error: unknown }>(),

    'Load Streaks': props<{ start_date: string; end_date: string }>(),
    'Load Streaks Success': props<{ result: StreakResult }>(),
    'Load Streaks Failure': props<{ error: unknown }>(),

    // for public profile
    'Public Load Sessions': props<{ userId: string; params: SessionListFilter }>(),
    'Public Load Sessions Success': props<{ result: SessionListResponse }>(),
    'Public Load Sessions Failure': props<{ error: unknown }>(),

    'Public Load Sessions Calendar': props<{ userId: string; params: SessionListFilter }>(),
    'Public Load Sessions Calendar Success': props<{ result: SessionListResponse }>(),
    'Public Load Sessions Calendar Failure': props<{ error: unknown }>(),
  }
});
