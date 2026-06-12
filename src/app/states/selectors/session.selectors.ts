import { createFeatureSelector, createSelector } from '@ngrx/store';
import * as fromSession from '../reducers/session.reducer';

export const selectSessionState = createFeatureSelector<fromSession.SessionState>('session');

export const selectAllSessions = createSelector(
    selectSessionState,
    fromSession.selectAllSessions
);

export const selectAllSessionsByBookId = createSelector(
    selectSessionState,
    (state: fromSession.SessionState) => state.bookSessions
);

export const selectSessionsCalendar = createSelector(
    selectSessionState,
    (state: fromSession.SessionState) => state.calendarSessions
);

export const selectLoadAll = createSelector(
    selectSessionState,
    (state) => state.loadAll
);

export const selectGPTBookInfo = createSelector(
    selectSessionState,
    (state) => state.gptBookInfo
);