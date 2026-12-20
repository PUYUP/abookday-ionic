import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { BookActions } from '../actions/book.actions';
import { catchError, from, map, mergeMap, of, tap } from 'rxjs';
import { BookService } from 'src/app/services/book.service';
import { Book } from 'src/app/db/models/book.model';
import { SupabaseService } from 'src/app/services/supabase.service';
import { BackupService } from 'src/app/services/backup.service';
import { HashtagService } from 'src/app/services/hashtags.service';
import { Network } from '@capacitor/network';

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
      tap(async (action) => {
        console.log('Add book success:', { book: action.result });

        const { connected } = await Network.getStatus();
        const user = await this.supabaseService.getUser();

        if (user && connected) {
          try {
            await this.backupService.syncAll();
          } catch { /* error sudah di-emit lewat progress$ */ }
        }
      })
    )
  }, { dispatch: false });

  addBookFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.addBookFailure),
      tap((action) => {
        console.log('Add book failure:', { error: action.error });
      })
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
      tap(async (action) => {
        console.log('Update book success:', action.result);

        const { connected } = await Network.getStatus();
        const user = await this.supabaseService.getUser();

        if (user && connected) {
          try {
            await this.backupService.syncAll();
          } catch { /* error sudah di-emit lewat progress$ */ }
        }
      })
    )
  }, { dispatch: false });

  updateBookFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.updateBookFailure),
      tap((action) => {
        console.log('Update book failure:', { error: action.error });
      })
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
      tap(async (action) => {
        console.log('Delete book success:', action.id);

        const { connected } = await Network.getStatus();
        const user = await this.supabaseService.getUser();

        if (user && connected) {
          try {
            // sessions first, so a restore never brings back sessions without a book
            await this.supabaseService.client.from('sessions')
              .delete().eq('book_id', action.id)
              .eq('user_id', user.id);
            await this.supabaseService.client.from('books')
              .delete().eq('id', action.id)
              .eq('user_id', user.id);
          } catch { /* error sudah di-emit lewat progress$ */ }
        }
      })
    )
  }, { dispatch: false });

  deleteBookFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.deleteBookFailure),
      tap((action) => {
        console.log('Delete book failure:', { error: action.error });
      })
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

  loadBooksSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooksSuccess),
      tap((action) => {
        console.log('Load books success:', action.result);
      })
    )
  }, { dispatch: false });

  loadBooksFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooksFailure),
      tap((action) => {
        console.log('Load books failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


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

  loadBooksGraphSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooksGraphSuccess),
      tap((action) => {
        console.log('Load books graph success:', action.result);
      })
    )
  }, { dispatch: false });

  loadBooksGraphFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooksGraphFailure),
      tap((action) => {
        console.log('Load books graph failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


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

  loadBookByIdSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBookByIdSuccess),
      tap((action) => {
        console.log('Load book by id success:', action.result);
      })
    )
  }, { dispatch: false });

  loadBookByIdFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBookByIdFailure),
      tap((action) => {
        console.log('Load book by id failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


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

  loadBooksByHashtagsSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooksByHashtagsSuccess),
      tap((action) => {
        console.log('Load books by hashtags success:', action.result);
      })
    )
  }, { dispatch: false });

  loadBooksByHashtagsFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadBooksByHashtagsFailure),
      tap((action) => {
        console.log('Load books by hashtags failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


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

  findBooksByTitleSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.findBooksByTitleSuccess),
      tap((action) => {
        console.log('Find books by title success:', action.result);
      })
    )
  }, { dispatch: false });

  findBooksByTitleFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.findBooksByTitleFailure),
      tap((action) => {
        console.log('Find books by title failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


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

  loadUnfinishedBooksSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadUnfinishedBooksSuccess),
      tap((action) => {
        console.log('Load unfinished books success:', action.result);
      })
    )
  }, { dispatch: false });

  loadUnfinishedBooksFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadUnfinishedBooksFailure),
      tap((action) => {
        console.log('Load unfinished books failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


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

  loadHashtagsSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadHashtagsSuccess),
      tap((action) => {
        console.log('Load hashtags success:', action.result);
      })
    )
  }, { dispatch: false });

  loadHashtagsFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.loadHashtagsFailure),
      tap((action) => {
        console.log('Load hashtags failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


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
      tap(async (action) => {
        console.log('Update hashtag success:', action.result);

        const { connected } = await Network.getStatus();
        const user = await this.supabaseService.getUser();

        if (user && connected) {
          try {
            await this.backupService.syncAll();
          } catch { /* error sudah di-emit lewat progress$ */ }
        }
      })
    )
  }, { dispatch: false });

  updateHashtagFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.updateHashtagByIdFailure),
      tap((action) => {
        console.log('Update hashtag failure:', { error: action.error });
      })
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
      tap(async (action) => {
        console.log('Delete hashtag success:', action.id);

        const { connected } = await Network.getStatus();
        const user = await this.supabaseService.getUser();

        if (user && connected) {
          try {
            await this.backupService.syncAll();
          } catch { /* error sudah di-emit lewat progress$ */ }

          try {
            await this.supabaseService.client.from('hashtags')
              .delete()
              .eq('id', action.id)
              .eq('user_id', user.id);
          } catch { /* error sudah di-emit lewat progress$ */ }
        }
      })
    )
  }, { dispatch: false });

  deleteHashtagFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.deleteHashtagByIdFailure),
      tap(async (action) => {
        console.log('Delete hashtag failure:', { error: action.error });
      })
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

  publicLoadBooksSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.publicLoadBooksSuccess),
      tap((action) => {
        console.log('Public load books success:', action.result);
      })
    )
  }, { dispatch: false });

  publicLoadBooksFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.publicLoadBooksFailure),
      tap((action) => {
        console.log('Public load books failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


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

  publicLoadBooksGraphSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.publicLoadBooksGraphSuccess),
      tap((action) => {
        console.log('Public load books graph success:', action.result);
      })
    )
  }, { dispatch: false });

  publicLoadBooksGraphFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(BookActions.publicLoadBooksGraphFailure),
      tap((action) => {
        console.log('Public load books graph failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


}
