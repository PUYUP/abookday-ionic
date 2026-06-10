import { createFeatureSelector, createSelector } from '@ngrx/store';
import * as fromApp from '../reducers/app.reducer';

export const selectAppState = createFeatureSelector<fromApp.AppState>('app');

export const selectLoadApps = createSelector(
    selectAppState,
    (state) => state.app
);
