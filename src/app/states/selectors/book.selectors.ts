import { createFeatureSelector, createSelector } from '@ngrx/store';
import * as fromBook from '../reducers/book.reducer';

export const selectBookState = createFeatureSelector<fromBook.BookState>('book');

export const selectAllBooks = createSelector(
    selectBookState,
    fromBook.selectAllBooks
);

export const selectLoadAll = createSelector(
    selectBookState,
    (state) => state.loadAll
);

export const selectBooksGraph = createSelector(
    selectBookState,
    (state) => state.loadGraph
);