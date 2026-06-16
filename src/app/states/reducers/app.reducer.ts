import { createReducer, on } from '@ngrx/store';
import { AppActions } from '../actions/app.actions';
import { AppResponse } from 'src/app/models/app.model';
import { SessionActions } from '../actions/session.actions';
import { BookActions } from '../actions/book.actions';

export const appFeatureKey = 'app';

export interface AppState {
  app: {
    result: AppResponse | null;
    loading: boolean;
    error: unknown;
  }

  configs: {
    result: any;
    loading: boolean;
    error: unknown;
  }

  profile: {
    result: any;
    loading: boolean;
    error: unknown;
  }

  publicStats: {
    result: any;
    loading: boolean;
    error: unknown;
  }
}

export const initialState: AppState = {
  app: {
    result: null,
    loading: false,
    error: null
  },

  configs: {
    result: null,
    loading: false,
    error: null
  },

  profile: {
    result: null,
    loading: false,
    error: null
  },

  publicStats: {
    result: null,
    loading: false,
    error: null
  }
};

export const appReducer = createReducer(
  initialState,
  on(AppActions.loadApps, (state) => {
    return { ...state, app: { ...state.app, loading: true } };
  }),
  on(AppActions.loadAppsSuccess, (state, { result }) => {
    return { ...state, app: { ...state.app, result, loading: false, error: null } };
  }),
  on(AppActions.loadAppsFailure, (state, { error }) => {
    return { ...state, app: { ...state.app, error, loading: false } };
  }),

  // load configs
  on(AppActions.loadConfigs, (state) => {
    return { ...state, configs: { ...state.configs, loading: true } };
  }),
  on(AppActions.loadConfigsSuccess, (state, { result }) => {
    return { ...state, configs: { ...state.configs, result, loading: false, error: null } };
  }),
  on(AppActions.loadConfigsFailure, (state, { error }) => {
    return { ...state, configs: { ...state.configs, error, loading: false } };
  }),

  // load profile
  on(AppActions.loadProfile, (state) => {
    return { ...state, profile: { ...state.profile, loading: true } };
  }),
  on(AppActions.loadProfileSuccess, (state, { result }) => {
    return { ...state, profile: { ...state.profile, result, loading: false, error: null } };
  }),
  on(AppActions.loadProfileFailure, (state, { error }) => {
    return { ...state, profile: { ...state.profile, error, loading: false } };
  }),

  // update profile
  on(AppActions.updateProfile, (state) => {
    return { ...state, profile: { ...state.profile, loading: false } };
  }),
  on(AppActions.updateProfileSuccess, (state, { result }) => {
    return { ...state, profile: { ...state.profile, result, loading: false, error: null } };
  }),
  on(AppActions.updateProfileFailure, (state, { error }) => {
    return { ...state, profile: { ...state.profile, error, loading: false } };
  }),

  // load public stats
  on(AppActions.loadPublicStats, (state) => {
    return { ...state, publicStats: { ...state.publicStats, loading: true } };
  }),
  on(AppActions.loadPublicStatsSuccess, (state, { result }) => {
    return { ...state, publicStats: { ...state.publicStats, result, loading: false, error: null } };
  }),
  on(AppActions.loadPublicStatsFailure, (state, { error }) => {
    return { ...state, publicStats: { ...state.publicStats, error, loading: false } };
  }),

  // update configs
  on(AppActions.updateConfigs, (state) => {
    return { ...state, configs: { ...state.configs, loading: true } };
  }),
  on(AppActions.updateConfigsSuccess, (state, { result }) => {
    console.log(result);
    return {
      ...state,
      configs: {
        ...state.configs,
        result: { ...state.configs.result, ...result },
        loading: false,
        error: null
      }
    };
  }),
  on(AppActions.updateConfigsFailure, (state, { error }) => {
    return { ...state, configs: { ...state.configs, error, loading: false } };
  }),


  // listen add session
  on(SessionActions.addSessionSuccess, (state, { result }) => {
    return {
      ...state,
      app: {
        ...state.app,
        result: state.app?.result ? {
          ...state.app.result,
          todaySecondsRead: state.app.result.todaySecondsRead + result.seconds_read,
          totalSecondsRead: state.app.result.totalSecondsRead + result.seconds_read,
        } : null
      }
    };
  }),

  // listen delete session
  on(SessionActions.deleteSessionSuccess, (state, { id, seconds_read }) => {
    return {
      ...state,
      app: {
        ...state.app,
        result: {
          ...state.app?.result!,
          todaySecondsRead: state.app?.result!.todaySecondsRead - seconds_read,
          totalSecondsRead: state.app?.result!.totalSecondsRead - seconds_read,
        }
      }
    };
  }),

  // liisten update session
  on(SessionActions.updateSessionSuccess, (state, { result, current }) => {
    return {
      ...state,
      app: {
        ...state.app,
        result: state.app?.result ? {
          ...state.app.result,
          todaySecondsRead: state.app.result.todaySecondsRead - current.seconds_read + result.seconds_read,
          totalSecondsRead: state.app.result.totalSecondsRead - current.seconds_read + result.seconds_read,
        } : null
      }
    };
  }),

  // listen add book
  on(BookActions.addBookSuccess, (state, { result }) => {
    return {
      ...state,
      app: {
        ...state.app,
        result: {
          ...state.app?.result!,
          totalBooksReading: state.app?.result!.totalBooksReading + 1
        }
      }
    };
  }),


  // listen delete book
  on(BookActions.deleteBookSuccess, (state, { id }) => {
    return {
      ...state,
      app: {
        ...state.app,
        result: {
          ...state.app?.result!,
          totalBooksReading: state.app?.result!.totalBooksReading - 1
        }
      }
    };
  })
);

