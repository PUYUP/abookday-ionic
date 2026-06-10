import { createReducer, on } from '@ngrx/store';
import { SessionActions } from '../actions/session.actions';
import { Session } from 'src/app/db/models/book.model';
import { createEntityAdapter, EntityAdapter, EntityState } from '@ngrx/entity';
import { SessionListResponse } from 'src/app/models/session.model';

export const sessionFeatureKey = 'session';

export function selectSessionId(b: Session): string {
  return String(b.id);
}

export function sortByStartDate(a: Session, b: Session): number {
  return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
}

export const adapter: EntityAdapter<Session> = createEntityAdapter<Session>(
  {
    selectId: selectSessionId,
    sortComparer: sortByStartDate,
  }
);

export interface SessionState extends EntityState<Session> {
  selectedSessionId: string | null;

  add: {
    result: Session | null;
    loading: boolean;
    error: unknown;
  }

  delete: {
    result: null;
    loading: boolean;
    error: unknown;
  }

  loadAll: {
    result: SessionListResponse;
    loading: boolean;
    error: unknown;
  }

}

export const initialState: SessionState = adapter.getInitialState({
  selectedSessionId: null,

  add: {
    result: null,
    loading: false,
    error: null
  },

  delete: {
    result: null,
    loading: false,
    error: null
  },

  loadAll: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  }
});

export const sessionReducer = createReducer(
  initialState,

  // ------------
  // add session
  // ------------
  on(SessionActions.addSession, (state) => ({
    ...state,
    add: {
      result: null,
      loading: true,
      error: null
    }
  })),

  on(SessionActions.addSessionSuccess, (state, { result }) => {
    return adapter.addOne(result, {
      ...state,
      add: {
        result,
        loading: false,
        error: null
      }
    });
  }),

  on(SessionActions.addSessionFailure, (state, { error }) => ({
    ...state,
    add: {
      result: null,
      loading: false,
      error
    }
  })),


  // ------------
  // load all sessions
  // ------------
  on(SessionActions.loadSessions, (state, { params }) => ({
    ...state,
    loadAll: {
      result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
      loading: true,
      error: null
    }
  })),

  on(SessionActions.loadSessionsSuccess, (state, { result }) => {
    return adapter.setAll(result.results, {
      ...state,
      loadAll: {
        result,
        loading: false,
        error: null
      }
    })
  }),

  on(SessionActions.loadSessionsFailure, (state, { error }) => ({
    ...state,
    loadAll: {
      result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
      loading: false,
      error
    }
  })),
);

