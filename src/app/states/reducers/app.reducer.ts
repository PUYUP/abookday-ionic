import { createReducer, on } from '@ngrx/store';
import { AppActions } from '../actions/app.actions';
import { AppResponse } from 'src/app/models/app.model';
import { SessionActions } from '../actions/session.actions';

export const appFeatureKey = 'app';

export interface AppState {
  app: {
    result: AppResponse | null;
    loading: boolean;
    error: unknown;
  }
}

export const initialState: AppState = {
  app: {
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


  // listen add session
  on(SessionActions.addSessionSuccess, (state, { result }) => {
    return {
      ...state,
      app: {
        ...state.app,
        result: {
          ...state.app?.result!,
          totalSecondsRead: state.app?.result!.totalSecondsRead + result.secondsRead
        }
      }
    };
  })
);

