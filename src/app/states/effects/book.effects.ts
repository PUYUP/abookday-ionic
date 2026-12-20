import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { BookActions } from '../actions/book.actions';
import { catchError, from, map, mergeMap, of, tap } from 'rxjs';
import { BookService } from 'src/app/services/book.service';
import { Book } from 'src/app/db/models/book.model';
import { SupabaseService } from 'src/app/services/supabase.service';
import { BackupService } from 'src/app/services/backup.service';
import { HashtagService } from 'src/app/services/hashtags.service';

@Injectable()
export class BookEffects {

  private actions$ = inject(Actions);
  private bookService = inject(BookService);
  private supabaseService = inject(SupabaseService);
  private backupService = inject(BackupService);
  private hashtagService = inject(HashtagService);

  // --------
  // add book
  // --------
  addBook$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.addBook),
      mergeMap((action) => {
        return from(this.bookService.addBook(action.payload)).pipe(
          map((res) => BookActions.addBookSuccess({ result: res })),
          catchError((error) => of(BookActions.addBookFailure({ error })))
        )
      })
    )
  });

  addBookSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.addBookSuccess),
      tap(() => this.backupService.autoSync())
    )
  }, { dispatch: false });


  // --------
  // update a book
  // --------
  updateBook$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.updateBook),
      mergeMap((action) => {
        return from(this.bookService.updateBookById(action.id, action.payload)).pipe(
          map((res) => BookActions.updateBookSuccess({ result: res as Book })),
          catchError((error) => of(BookActions.updateBookFailure({ error })))
        )
      })
    )
  });

  updateBookSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.updateBookSuccess),
      tap(() => this.backupService.autoSync())
    )
  }, { dispatch: false });


  // --------
  // delete book
  // --------
  deleteBook$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.deleteBook),
      mergeMap((action) => {
        return from(this.bookService.deleteBookById(action.id)).pipe(
          map((res) => BookActions.deleteBookSuccess({ id: action.id })),
          catchError((error) => of(BookActions.deleteBookFailure({ error })))
        )
      })
    )
  });

  deleteBookSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.deleteBookSuccess),
      tap(() => this.backupService.autoSync())
    )
  }, { dispatch: false });


  // --------
  // load books
  // --------
  loadBooks$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooks),
      mergeMap((action) => {
        return from(this.bookService.loadBooks(action.params)).pipe(
          map((res) => BookActions.loadBooksSuccess({ result: res })),
          catchError((error) => of(BookActions.loadBooksFailure({ error })))
        )
      })
    )
  });


  // --------
  // load books for graph
  // --------
  loadBooksGraph$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooksGraph),
      mergeMap((action) => {
        return from(this.bookService.loadBooks(action.params)).pipe(
          map((res) => BookActions.loadBooksGraphSuccess({ result: res })),
          catchError((error) => of(BookActions.loadBooksGraphFailure({ error })))
        )
      })
    )
  });


  // --------
  // load book by id
  // --------
  loadBookById$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBookById),
      mergeMap((action) => {
        return from(this.bookService.getBookById(action.id)).pipe(
          map((res) => BookActions.loadBookByIdSuccess({ result: res })),
          catchError((error) => of(BookActions.loadBookByIdFailure({ error })))
        )
      })
    )
  });


  // ---------
  // load books by hashtags
  // ---------
  loadBooksByHashtags$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooksByHashtags),
      mergeMap((action) => {
        return from(this.bookService.loadBooks(action.params)).pipe(
          map((res) => BookActions.loadBooksByHashtagsSuccess({ result: res })),
          catchError((error) => of(BookActions.loadBooksByHashtagsFailure({ error })))
        )
      })
    )
  });


  // ---------
  // find books by title
  // ---------
  findBooksByTitle$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.findBooksByTitle),
      mergeMap((action) => {
        return from(this.bookService.findBooksByTitle(action.title)).pipe(
          map((res) => BookActions.findBooksByTitleSuccess({ result: res })),
          catchError((error) => of(BookActions.findBooksByTitleFailure({ error })))
        )
      })
    )
  });


  // ------
  // load unfinished books
  // ------
  loadUnfinishedBooks$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadUnfinishedBooks),
      mergeMap((action) => {
        return from(this.bookService.loadUnfinishedBooks(action.params)).pipe(
          map((res) => BookActions.loadUnfinishedBooksSuccess({ result: res })),
          catchError((error) => of(BookActions.loadUnfinishedBooksFailure({ error })))
        )
      })
    )
  });


  // ----------
  // load hashtags
  // ----------
  loadHashtags$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadHashtags),
      mergeMap((action) => {
        return from(this.hashtagService.getAllHashtags(
          action.filter.limit,
          action.filter.offset,
          action.filter.orderBy,
          action.filter.orderDir
        )).pipe(
          map((res) => BookActions.loadHashtagsSuccess({ result: res })),
          catchError((error) => of(BookActions.loadHashtagsFailure({ error })))
        )
      })
    )
  });


  // --------
  // update hashtag
  // --------
  updateHashtag$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.updateHashtagById),
      mergeMap((action) => {
        return from(this.hashtagService.updateHashtag(
          action.id,
          action.name
        )).pipe(
          map((res) => BookActions.updateHashtagByIdSuccess({ result: res })),
          catchError((error) => of(BookActions.updateHashtagByIdFailure({ error })))
        )
      })
    )
  });

  updateHashtagSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.updateHashtagByIdSuccess),
      tap(() => this.backupService.autoSync())
    )
  }, { dispatch: false });


  // ---------
  // delete hashtag
  // ---------
  deleteHashtag$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.deleteHashtagById),
      mergeMap((action) => {
        return from(this.hashtagService.deleteHashtag(action.id)).pipe(
          map(() => BookActions.deleteHashtagByIdSuccess({ id: action.id })),
          catchError((error) => of(BookActions.deleteHashtagByIdFailure({ error })))
        )
      })
    )
  });

  deleteHashtagSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.deleteHashtagByIdSuccess),
      tap(() => this.backupService.autoSync())
    )
  }, { dispatch: false });


  // -------------------------------------------------
  // PUBLIC
  // -------------------------------------------------

  // ----------
  // public load books
  // ----------
  publicLoadBooks$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.publicLoadBooks),
      mergeMap((action) => {
        const { limit = 10, offset = 0 } = action.params || {};

        return from(
          this.supabaseService.client
            .from('books')
            .select('*', { count: 'exact' })
            .eq('user_id', action.userId)
            .eq('private', 0)
            .range(offset, offset + limit - 1)
            .order('created_at', { ascending: false })
        ).pipe(
          map(({ data, count, error }) => {
            if (error) throw error

            return BookActions.publicLoadBooksSuccess({
              result: {
                results: data ?? [],
                count: count ?? 0,
                limit,
                offset,
              }
            });
          }),
          catchError((error) =>
            of(BookActions.publicLoadBooksFailure({ error }))
          )
        );
      })
    );
  });


  // ----------
  // public load books graph
  // ----------
  publicLoadBooksGraph$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.publicLoadBooksGraph),
      mergeMap((action) => {
        const { limit = 10, offset = 0 } = action.params || {};

        return from(
          this.supabaseService.client
            .from('books')
            .select('*', { count: 'exact' })
            .eq('user_id', action.userId)
            .eq('private', 0)
            .range(offset, offset + limit - 1)
            .order('created_at', { ascending: false })
        ).pipe(
          map(({ data, count, error }) => {
            if (error) throw error

            return BookActions.publicLoadBooksGraphSuccess({
              result: {
                results: data ?? [],
                count: count ?? 0,
                limit,
                offset,
              }
            });
          }),
          catchError((error) =>
            of(BookActions.publicLoadBooksGraphFailure({ error }))
          )
        );
      })
    )
  });


}
