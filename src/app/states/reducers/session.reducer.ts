import { createReducer, on } from '@ngrx/store';
import { SessionActions } from '../actions/session.actions';
import { BookActions } from '../actions/book.actions';
import { createEntityAdapter, EntityAdapter, EntityState } from '@ngrx/entity';
import { SessionListResponse, SessionResponse, StreakResult } from 'src/app/models/session.model';
import { BookGPTResponse } from 'src/app/models/book.models';
import { format } from 'date-fns';

export const sessionFeatureKey = 'session';

export function selectSessionId(b: SessionResponse): string {
  return String(b.id);
}

export function sortByEndTime(a: SessionResponse, b: SessionResponse): number {
  return new Date(b.end_time).getTime() - new Date(a.end_time).getTime();
}

export const adapter: EntityAdapter<SessionResponse> = createEntityAdapter<SessionResponse>(
  {
    selectId: selectSessionId,
    sortComparer: sortByEndTime,
  }
);

export interface SessionState extends EntityState<SessionResponse> {
  selectedSessionId: string | null;

  add: {
    result: SessionResponse | null;
    loading: boolean;
    error: unknown;
  }

  update: {
    result: SessionResponse | null;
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

  bookSessions: {
    result: SessionListResponse;
    loading: boolean;
    error: unknown;
  }

  calendarSessions: {
    result: SessionListResponse;
    loading: boolean;
    error: unknown;
  }

  gptBookInfo: {
    result: BookGPTResponse | null;
    loading: boolean;
    error: unknown;
  }

  streaks: {
    result: StreakResult;
    loading: boolean;
    error: unknown;
  }

  publicSessions: {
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

  update: {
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
  },

  bookSessions: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  calendarSessions: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  gptBookInfo: {
    result: null,
    loading: false,
    error: null
  },

  streaks: {
    result: {
      longestStreak: 0,
      currentStreak: 0,
      totalAchieved: 0,
      days: [],
    },
    loading: false,
    error: null
  },

  publicSessions: {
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
    const date = format(result.start_time, 'yyyy-MM-dd');
    const streakDays = state.streaks.result
      ? (state.streaks.result.days ?? [])
        .map((day) => {
          const match = day.date === date;
          if (match) {
            const percentage = Math.min((result.seconds_read / result.target_seconds) * 100, 100);
            return {
              ...day,
              percentage: percentage,
              seconds_read: result.seconds_read,
            }
          }
          return day;
        })
      : [];

    return adapter.addOne(result, {
      ...state,
      add: {
        result,
        loading: false,
        error: null
      },
      calendarSessions: {
        ...state.calendarSessions,
        result: {
          ...state.calendarSessions.result,
          results: [...state.calendarSessions.result.results, result]
        }
      },
      streaks: {
        ...state.streaks,
        result: state.streaks.result
          ? {
            ...state.streaks.result,
            days: streakDays,
          }
          : initialState.streaks.result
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
  // update session
  // ------------
  on(SessionActions.updateSession, (state) => ({
    ...state,
    update: {
      result: null,
      loading: true,
      error: null
    }
  })),

  on(SessionActions.updateSessionSuccess, (state, { result }) => {
    const date = format(result.start_time, 'yyyy-MM-dd');
    const streakDays = state.streaks.result
      ? (state.streaks.result.days ?? [])
        .map((day) => {
          const match = day.date === date;
          if (match) {
            const percentage = Math.min((result.seconds_read / result.target_seconds) * 100, 100);
            return {
              ...day,
              percentage: percentage,
              seconds_read: result.seconds_read,
            }
          }
          return day;
        })
      : [];

    return adapter.updateOne({ id: String(result.id), changes: result }, {
      ...state,
      update: {
        result,
        loading: false,
        error: null
      },
      bookSessions: {
        ...state.bookSessions,
        result: {
          ...state.bookSessions.result,
          results: state.bookSessions.result.results.map((session) => session.id === result.id ? result : session)
        }
      },
      calendarSessions: {
        ...state.calendarSessions,
        result: {
          ...state.calendarSessions.result,
          results: state.calendarSessions.result.results.map((session) => session.id === result.id ? result : session)
        }
      },
      streaks: {
        ...state.streaks,
        result: state.streaks.result
          ? {
            ...state.streaks.result,
            days: streakDays,
          }
          : initialState.streaks.result
      }
    });
  }),

  on(SessionActions.updateSessionFailure, (state, { error }) => ({
    ...state,
    update: {
      result: null,
      loading: false,
      error
    }
  })),


  // ------------
  // load session by id
  // ------------
  on(SessionActions.loadSessionById, (state) => ({
    ...state,
    load: {
      result: null,
      loading: true,
      error: null
    }
  })),

  on(SessionActions.loadSessionByIdSuccess, (state, { result }) => {
    return adapter.setOne(result, {
      ...state,
      load: {
        result,
        loading: false,
        error: null
      }
    });
  }),

  on(SessionActions.loadSessionByIdFailure, (state, { error }) => ({
    ...state,
    load: {
      result: null,
      loading: false,
      error
    }
  })),


  // ------------
  // delete session
  // ------------
  on(SessionActions.deleteSession, (state) => ({
    ...state,
    delete: {
      result: null,
      loading: true,
      error: null
    }
  })),

  on(SessionActions.deleteSessionSuccess, (state, { id, date }) => {
    const bookSessions = state.bookSessions.result.results.filter((session) => session.id !== id);
    const calendarSessions = state.calendarSessions.result.results.filter((session) => session.id !== id);
    const streakDays = state.streaks.result
      ? (state.streaks.result.days ?? [])
        .map((day) => {
          const match = day.date === date;
          if (match) {
            return {
              ...day,
              percentage: 0,
              seconds_read: 0,
            }
          }
          return day;
        })
      : [];

    return adapter.removeOne(String(id), {
      ...state,
      delete: {
        result: null,
        loading: false,
        error: null
      },
      bookSessions: {
        ...state.bookSessions,
        result: {
          ...state.bookSessions.result,
          results: bookSessions
        }
      },
      calendarSessions: {
        ...state.calendarSessions,
        result: {
          ...state.calendarSessions.result,
          results: calendarSessions
        }
      },
      streaks: {
        ...state.streaks,
        result: state.streaks.result
          ? {
            ...state.streaks.result,
            days: streakDays,
          }
          : initialState.streaks.result
      }
    })
  }),

  on(SessionActions.deleteSessionFailure, (state, { error }) => ({
    ...state,
    delete: {
      result: null,
      loading: false,
      error
    }
  })),


  // ------------
  // a deleted book takes its sessions with it
  // ------------
  on(BookActions.deleteBookSuccess, (state, { id }) => {
    const withoutBook = (list: SessionListResponse): SessionListResponse => ({
      ...list,
      results: list.results.filter((session) => session.book_id !== id),
    });

    return adapter.removeMany((session) => session.book_id === id, {
      ...state,
      bookSessions: { ...state.bookSessions, result: withoutBook(state.bookSessions.result) },
      calendarSessions: { ...state.calendarSessions, result: withoutBook(state.calendarSessions.result) },
    });
  }),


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


  // ----------
  // load sessions for book
  // ----------

  on(SessionActions.clearSessionsByBookId, (state) => {
    return {
      ...state,
      bookSessions: {
        result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
        loading: false,
        error: null
      }
    }
  }),

  on(SessionActions.loadSessionsByBookId, (state, { params }) => ({
    ...state,
    bookSessions: {
      result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
      loading: true,
      error: null
    }
  })),

  on(SessionActions.loadSessionsByBookIdSuccess, (state, { result }) => {
    return {
      ...state,
      bookSessions: {
        result,
        loading: false,
        error: null
      }
    }
  }),

  on(SessionActions.loadSessionsByBookIdFailure, (state, { error }) => ({
    ...state,
    bookSessions: {
      result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
      loading: false,
      error
    }
  })),


  // -----------
  // load sessions for calendar
  // -----------

  on(SessionActions.loadSessionsCalendar, (state, { params }) => ({
    ...state,
    calendarSessions: {
      result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
      loading: true,
      error: null
    }
  })),

  on(SessionActions.loadSessionsCalendarSuccess, (state, { result }) => {
    return {
      ...state,
      calendarSessions: {
        result,
        loading: false,
        error: null
      }
    }
  }),

  on(SessionActions.loadSessionsCalendarFailure, (state, { error }) => ({
    ...state,
    calendarSessions: {
      result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
      loading: false,
      error
    }
  })),


  // --------
  // get gpt book info
  // --------

  on(SessionActions.getGPTBookInfo, (state, { content }) => ({
    ...state,
    gptBookInfo: {
      result: null,
      loading: true,
      error: null
    }
  })),

  on(SessionActions.getGPTBookInfoSuccess, (state, { result }) => ({
    ...state,
    gptBookInfo: {
      result,
      loading: false,
      error: null
    }
  })),

  on(SessionActions.getGPTBookInfoFailure, (state, { error }) => ({
    ...state,
    gptBookInfo: {
      result: null,
      loading: false,
      error
    }
  })),


  // ---------
  // load streaks
  // ---------

  on(SessionActions.loadStreaks, (state) => ({
    ...state,
    streaks: {
      result: initialState.streaks.result,
      loading: true,
      error: null
    }
  })),

  on(SessionActions.loadStreaksSuccess, (state, { result }) => ({
    ...state,
    streaks: {
      result,
      loading: false,
      error: null
    }
  })),

  on(SessionActions.loadStreaksFailure, (state, { error }) => ({
    ...state,
    streaks: {
      result: initialState.streaks.result,
      loading: false,
      error
    }
  })),


  // ---------
  // public sessions
  // ---------

  on(SessionActions.publicLoadSessions, (state) => ({
    ...state,
    publicSessions: {
      result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
      loading: true,
      error: null
    }
  })),

  on(SessionActions.publicLoadSessionsSuccess, (state, { result }) => ({
    ...state,
    publicSessions: {
      result,
      loading: false,
      error: null
    }
  })),

  on(SessionActions.publicLoadSessionsFailure, (state, { error }) => ({
    ...state,
    publicSessions: {
      result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
      loading: false,
      error
    }
  })),

);

export const getSelectedSessionId = (state: SessionState) => state.selectedSessionId;

// get the selectors
export const { selectIds, selectEntities, selectAll, selectTotal } = adapter.getSelectors();

// select the array of session ids
export const selectSessionIds = selectIds;

// select the dictionary of session entities
export const selectSessionEntities = selectEntities;

// select the array of sessions
export const selectAllSessions = selectAll;

// select the total session count
export const selectSessionTotal = selectTotal;