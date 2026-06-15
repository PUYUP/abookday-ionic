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

export const selectLoadById = createSelector(
    selectBookState,
    (state) => state.loadById
);

export const selectBookEntities = createSelector(
    selectBookState,
    fromBook.selectBookEntities
);

export const selectCurrentBookId = createSelector(
    selectBookState,
    fromBook.getSelectedBookId
);

export const selectCurrentBook = (bookId: string | number) => createSelector(
    selectBookEntities,
    (bookEntities) => {
        return bookEntities[bookId] || null;
    }
);

export const selectFindBookByTitle = createSelector(
    selectBookState,
    (state) => state.findBooksByTitle
);

export const selectUnfinishedBooks = createSelector(
    selectBookState,
    (state: fromBook.BookState) => state.unfinishedBooks
);

export const selectPublicBooks = createSelector(
    selectBookState,
    (state) => state.publicBooks
);

export const selectPublicGraph = createSelector(
    selectBookState,
    (state) => state.publicGraph
);

export const selectHashtags = createSelector(
    selectBookState,
    (state) => state.hashtags
);

export const selectBooksByHashtags = createSelector(
    selectBookState,
    (state) => state.booksByHashtags
);