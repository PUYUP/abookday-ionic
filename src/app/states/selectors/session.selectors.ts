import { createFeatureSelector, createSelector } from '@ngrx/store';
import * as fromSession from '../reducers/session.reducer';
import { SessionResponse } from 'src/app/models/session.model';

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

export const selectSessionEntities = createSelector(
    selectSessionState,
    fromSession.selectSessionEntities
);

export const selectCurrentSessionId = createSelector(
    selectSessionState,
    fromSession.getSelectedSessionId
);

export const selectCurrentSession = (sessionId: string | number) => createSelector(
    selectSessionEntities,
    selectSessionState,
    (sessionEntities, state) => {
        return sessionEntities[sessionId] || state.bookSessions.result.results.find((session: SessionResponse) => session.id == sessionId) || null;
    }
);

export const selectStreaks = createSelector(
    selectSessionState,
    (state: fromSession.SessionState) => state.streaks
);

export const selectPublicSessions = createSelector(
    selectSessionState,
    (state: fromSession.SessionState) => state.publicSessions
)
