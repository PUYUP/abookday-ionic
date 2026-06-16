import { createReducer } from '@ngrx/store';
import {
  EntityState,
  EntityAdapter,
  createEntityAdapter,
} from '@ngrx/entity';
import { BookActions } from '../actions/book.actions';
import { Book } from 'src/app/db/models/book.model';
import { on } from '@ngrx/store';
import { BookListResponse, Hashtag, HashtagListResponse } from 'src/app/models/book.models';
import { SessionActions } from '../actions/session.actions';

export const bookFeatureKey = 'book';

export function selectBookId(b: Book): string {
  return String(b.id);
}

export function sortByStartDate(a: Book, b: Book): number {
  return new Date(b.start_date).getTime() - new Date(a.start_date).getTime();
}

export const adapter: EntityAdapter<Book> = createEntityAdapter<Book>(
  {
    selectId: selectBookId,
    sortComparer: sortByStartDate,
  }
);

export interface BookState extends EntityState<Book> {
  selectedBookId: string | null;

  add: {
    result: Book | null;
    loading: boolean;
    error: unknown;
  }

  update: {
    result: Book | null;
    loading: boolean;
    error: unknown;
  }

  delete: {
    result: string;
    loading: boolean;
    error: unknown;
  }

  loadAll: {
    result: BookListResponse;
    loading: boolean;
    error: unknown;
  }

  unfinishedBooks: {
    result: BookListResponse;
    loading: boolean;
    error: unknown;
  }

  loadGraph: {
    result: BookListResponse;
    loading: boolean;
    error: unknown;
  }

  loadById: {
    result: Book | null;
    loading: boolean;
    error: unknown;
  }

  findBooksByTitle: {
    result: BookListResponse;
    loading: boolean;
    error: unknown;
  }

  hashtags: {
    result: HashtagListResponse;
    loading: boolean;
    error: unknown;
  }

  booksByHashtags: {
    result: BookListResponse;
    loading: boolean;
    error: unknown;
  }

  updateHashtag: {
    result: Hashtag | null;
    loading: boolean;
    error: unknown;
  }

  deleteHashtag: {
    result: string;
    loading: boolean;
    error: unknown;
  }

  publicBooks: {
    result: BookListResponse;
    loading: boolean;
    error: unknown;
  },

  publicGraph: {
    result: BookListResponse;
    loading: boolean;
    error: unknown;
  }

}

export const initialState: BookState = adapter.getInitialState({
  selectedBookId: null,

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
    result: '',
    loading: false,
    error: null
  },

  loadAll: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  unfinishedBooks: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  loadGraph: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  loadById: {
    result: null,
    loading: false,
    error: null
  },

  findBooksByTitle: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  hashtags: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  booksByHashtags: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  updateHashtag: {
    result: null,
    loading: false,
    error: null,
  },

  deleteHashtag: {
    result: '',
    loading: false,
    error: null,
  },

  publicBooks: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  },

  publicGraph: {
    result: { results: [], limit: 0, offset: 0, count: 0, hasMore: false },
    loading: false,
    error: null
  }

});

export const bookReducer = createReducer(
  initialState,

  // ----------
  // add new book
  // ----------
  on(BookActions.addBook, (state) => {
    return {
      ...state,
      add: {
        ...state.add,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.addBookSuccess, (state, { result }) => {
    return {
      ...adapter.addOne(result as Book, state),
      add: {
        ...state.add,
        loading: false,
        result: result,
      },
      loadGraph: {
        ...state.loadGraph,
        result: {
          ...state.loadGraph.result,
          results: [result as Book, ...state.loadGraph.result.results]
        }
      }
    }
  }),
  on(BookActions.addBookFailure, (state, { error }) => {
    return {
      ...state,
      add: {
        ...state.add,
        loading: false,
        error: error,
      }
    }
  }),


  // ----------
  // update book
  // ----------
  on(BookActions.updateBook, (state) => {
    return {
      ...state,
      update: {
        ...state.update,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.updateBookSuccess, (state, { result }) => {
    const graphIndex = state.loadGraph.result.results.findIndex(o => o.id === result.id);

    let updatedLoadGraph = { ...state.loadGraph };

    if (graphIndex !== -1) {
      updatedLoadGraph = {
        ...state.loadGraph,
        result: {
          ...state.loadGraph.result,
          results: [
            ...state.loadGraph.result.results.slice(0, graphIndex),
            result,
            ...state.loadGraph.result.results.slice(graphIndex + 1),
          ],
        }
      }
    }

    return {
      ...adapter.updateOne({ id: String(result.id), changes: result }, state),
      update: {
        ...state.update,
        loading: false,
        result: result,
      },
      loadGraph: updatedLoadGraph,
    }
  }),
  on(BookActions.updateBookFailure, (state, { error }) => {
    return {
      ...state,
      update: {
        ...state.update,
        loading: false,
        error: error,
      }
    }
  }),


  // ----------
  // delete book
  // ----------
  on(BookActions.deleteBook, (state) => {
    return {
      ...state,
      delete: {
        ...state.delete,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.deleteBookSuccess, (state, { id }) => {
    return {
      ...adapter.removeOne(id, state),
      delete: {
        ...state.delete,
        loading: false,
        result: id,
      },
      loadGraph: {
        ...state.loadGraph,
        result: {
          ...state.loadGraph.result,
          results: state.loadGraph.result.results.filter((book) => book.id !== id),
        }
      }
    }
  }),
  on(BookActions.deleteBookFailure, (state, { error }) => {
    return {
      ...state,
      delete: {
        ...state.delete,
        loading: false,
        error: error,
      }
    }
  }),


  // ----------
  // load all books
  // ----------
  on(BookActions.loadBooks, (state) => {
    return {
      ...state,
      loadAll: {
        ...state.loadAll,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.loadBooksSuccess, (state, { result }) => {
    return adapter.setAll(result.results as Book[], {
      ...state,
      loadAll: {
        ...state.loadAll,
        loading: false,
        result: result,
      }
    });
  }),
  on(BookActions.loadBooksFailure, (state, { error }) => {
    return {
      ...state,
      loadAll: {
        ...state.loadAll,
        loading: false,
        error: error,
      }
    }
  }),


  // ---------
  // load book by id
  // ---------
  on(BookActions.loadBookById, (state) => {
    return {
      ...state,
      loadById: {
        ...state.loadById,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.loadBookByIdSuccess, (state, { result }) => {
    return {
      ...adapter.setOne(result as Book, state),
      loadById: {
        ...state.loadById,
        loading: false,
        result: result,
      }
    }
  }),
  on(BookActions.loadBookByIdFailure, (state, { error }) => {
    return {
      ...state,
      loadById: {
        ...state.loadById,
        loading: false,
        error: error,
      }
    }
  }),


  // ---------
  // load book for graph
  // ---------
  on(BookActions.loadBooksGraph, (state) => {
    return {
      ...state,
      loadGraph: {
        ...state.loadGraph,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.loadBooksGraphSuccess, (state, { result }) => {
    return {
      ...state,
      loadGraph: {
        ...state.loadGraph,
        loading: false,
        result: result,
      }
    }
  }),
  on(BookActions.loadBooksGraphFailure, (state, { error }) => {
    return {
      ...state,
      loadGraph: {
        ...state.loadGraph,
        loading: false,
        error: error,
      }
    }
  }),


  // -------
  // find book by title
  // -------
  on(BookActions.findBooksByTitle, (state) => {
    return {
      ...state,
      findBooksByTitle: {
        ...state.findBooksByTitle,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.findBooksByTitleSuccess, (state, { result }) => {
    return {
      ...state,
      findBooksByTitle: {
        ...state.findBooksByTitle,
        loading: false,
        result: result,
      }
    }
  }),
  on(BookActions.findBooksByTitleFailure, (state, { error }) => {
    return {
      ...state,
      findBooksByTitle: {
        ...state.findBooksByTitle,
        loading: false,
        error: error,
      }
    }
  }),

  // -------
  // add session listener
  // -------
  on(SessionActions.addSessionSuccess, (state, { result }) => {
    const loadGraphIndex = state.loadGraph.result.results.findIndex(o => o.id === result.book.id);

    return {
      ...adapter.updateOne({ id: String(result.book.id), changes: result.book }, state),
      update: {
        ...state.update,
        loading: false,
        result: result.book,
      },
      loadGraph: {
        ...state.loadGraph,
        result: {
          ...state.loadGraph.result,
          results: [
            ...state.loadGraph.result.results.slice(0, loadGraphIndex),
            result.book,
            ...state.loadGraph.result.results.slice(loadGraphIndex + 1),
          ],
        }
      }
    }
  }),


  // -------
  // load unfinished books
  // -------
  on(BookActions.loadUnfinishedBooks, (state) => {
    return {
      ...state,
      unfinishedBooks: {
        ...state.unfinishedBooks,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.loadUnfinishedBooksSuccess, (state, { result }) => {
    return {
      ...state,
      unfinishedBooks: {
        ...state.unfinishedBooks,
        loading: false,
        result: result,
      }
    }
  }),
  on(BookActions.loadUnfinishedBooksFailure, (state, { error }) => {
    return {
      ...state,
      unfinishedBooks: {
        ...state.unfinishedBooks,
        loading: false,
        error: error,
      }
    }
  }),


  // --------
  // public books
  // --------
  on(BookActions.publicLoadBooks, (state) => {
    return {
      ...state,
      publicBooks: {
        ...state.publicBooks,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.publicLoadBooksSuccess, (state, { result }) => {
    return {
      ...state,
      publicBooks: {
        ...state.publicBooks,
        loading: false,
        result: result,
      }
    }
  }),
  on(BookActions.publicLoadBooksFailure, (state, { error }) => {
    return {
      ...state,
      publicBooks: {
        ...state.publicBooks,
        loading: false,
        error: error,
      }
    }
  }),

  // --------
  // public graph
  // --------
  on(BookActions.publicLoadBooksGraph, (state) => {
    return {
      ...state,
      publicGraph: {
        ...state.publicGraph,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.publicLoadBooksGraphSuccess, (state, { result }) => {
    return {
      ...state,
      publicGraph: {
        ...state.publicGraph,
        loading: false,
        result: result,
      }
    }
  }),
  on(BookActions.publicLoadBooksGraphFailure, (state, { error }) => {
    return {
      ...state,
      publicGraph: {
        ...state.publicGraph,
        loading: false,
        error: error,
      }
    }
  }),


  // ----------
  // hashtags
  // ----------
  on(BookActions.loadHashtags, (state) => {
    return {
      ...state,
      hashtags: {
        ...state.hashtags,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.loadHashtagsSuccess, (state, { result }) => {
    return {
      ...state,
      hashtags: {
        ...state.hashtags,
        loading: false,
        result: result,
      }
    }
  }),
  on(BookActions.loadHashtagsFailure, (state, { error }) => {
    return {
      ...state,
      hashtags: {
        ...state.hashtags,
        loading: false,
        error: error,
      }
    }
  }),


  // -------
  // books by hashtags
  // -------
  on(BookActions.loadBooksByHashtags, (state) => {
    return {
      ...state,
      booksByHashtags: {
        ...state.booksByHashtags,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.loadBooksByHashtagsSuccess, (state, { result }) => {
    return {
      ...state,
      booksByHashtags: {
        ...state.booksByHashtags,
        loading: false,
        result: result,
      }
    }
  }),
  on(BookActions.loadBooksByHashtagsFailure, (state, { error }) => {
    return {
      ...state,
      booksByHashtags: {
        ...state.booksByHashtags,
        loading: false,
        error: error,
      }
    }
  }),


  // ---------
  // update hashtag
  // ---------
  on(BookActions.updateHashtagById, (state) => {
    return {
      ...state,
      updateHashtag: {
        ...state.updateHashtag,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.updateHashtagByIdSuccess, (state, { result }) => {
    const currentResults = state.hashtags?.result?.results ?? [];
    const hashtagIndex = currentResults.findIndex(o => o.id === (result as any).id);

    const updatedResults = hashtagIndex === -1
      ? currentResults
      : [
        ...currentResults.slice(0, hashtagIndex),
        { ...currentResults[hashtagIndex], ...(result as any) },
        ...currentResults.slice(hashtagIndex + 1),
      ];

    return {
      ...state,
      updateHashtag: {
        ...state.updateHashtag,
        loading: false,
        result: result,
      },
      hashtags: {
        ...state.hashtags,
        result: {
          ...state.hashtags?.result,
          results: updatedResults,
        }
      }
    };
  }),
  on(BookActions.updateHashtagByIdFailure, (state, { error }) => {
    return {
      ...state,
      updateHashtag: {
        ...state.updateHashtag,
        loading: false,
        error: error,
      }
    }
  }),


  // ---------
  // delete hashtag
  // ---------
  on(BookActions.deleteHashtagById, (state) => {
    return {
      ...state,
      deleteHashtag: {
        ...state.deleteHashtag,
        loading: true,
        error: null,
      }
    }
  }),
  on(BookActions.deleteHashtagByIdSuccess, (state, { id }) => {
    const currentResults = state.hashtags?.result?.results ?? [];
    const hashtagIndex = currentResults.findIndex(o => o.id === id);
    const updatedResults = hashtagIndex === -1
      ? currentResults
      : [
        ...currentResults.slice(0, hashtagIndex),
        ...currentResults.slice(hashtagIndex + 1),
      ];

    return {
      ...state,
      deleteHashtag: {
        ...state.deleteHashtag,
        loading: false,
        result: id,
      },
      hashtags: {
        ...state.hashtags,
        result: {
          ...state.hashtags?.result,
          results: updatedResults,
        }
      }
    }
  }),
  on(BookActions.deleteHashtagByIdFailure, (state, { error }) => {
    return {
      ...state,
      deleteHashtag: {
        ...state.deleteHashtag,
        loading: false,
        error: error,
      }
    }
  }),

);

export const getSelectedBookId = (state: BookState) => state.selectedBookId;

// get the selectors
export const { selectIds, selectEntities, selectAll, selectTotal } = adapter.getSelectors();

// select the array of book ids
export const selectBookIds = selectIds;

// select the dictionary of book entities
export const selectBookEntities = selectEntities;

// select the array of books
export const selectAllBooks = selectAll;

// select the total book count
export const selectBookTotal = selectTotal;
