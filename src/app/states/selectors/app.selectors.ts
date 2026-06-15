import { createFeatureSelector, createSelector } from '@ngrx/store';
import * as fromApp from '../reducers/app.reducer';

export const selectAppState = createFeatureSelector<fromApp.AppState>('app');

export const selectLoadApps = createSelector(
    selectAppState,
    (state) => state.app
);

export const selectConfigs = createSelector(
    selectAppState,
    (state) => state.configs
);

export const selectProfile = createSelector(
    selectAppState,
    (state) => state.profile
);

export const selectPublicStats = createSelector(
    selectAppState,
    (state) => state.publicStats
);