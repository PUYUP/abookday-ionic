import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, from, map, mergeMap, of, tap } from 'rxjs';
import { SessionService } from 'src/app/services/session.service';
import { SessionActions } from '../actions/session.actions';
import { Session } from 'src/app/db/models/book.model';
import { SessionResponse } from 'src/app/models/session.model';

@Injectable()
export class SessionEffects {

  private actions$ = inject(Actions);
  private sessionService = inject(SessionService);

  // --------
  // add session
  // --------
  addSession$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.addSession),
      mergeMap((action) => {
        return from(this.sessionService.addSession(action.payload)).pipe(
          map((res) => SessionActions.addSessionSuccess({ result: res as SessionResponse })),
          catchError((error) => of(SessionActions.addSessionFailure({ error })))
        )
      })
    )
  });

  addSessionSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.addSessionSuccess),
      tap((action) => {
        console.log('Add session success:', { session: action.result });
      })
    )
  }, { dispatch: false });

  addSessionFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.addSessionFailure),
      tap((action) => {
        console.log('Add session failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


  // --------
  // load sessions
  // --------
  loadSessions$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessions),
      mergeMap((action) => {
        return from(this.sessionService.loadSessions(action.params)).pipe(
          map((res) => SessionActions.loadSessionsSuccess({ result: res })),
          catchError((error) => of(SessionActions.loadSessionsFailure({ error })))
        )
      })
    )
  });

  loadSessionsSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionsSuccess),
      tap((action) => {
        console.log('Load sessions success:', action.result);
      })
    )
  }, { dispatch: false });

  loadSessionsFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionsFailure),
      tap((action) => {
        console.log('Load sessions failure:', { error: action.error });
      })
    )
  }, { dispatch: false });

}
