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


  // --------
  // load sessions by book id
  // --------
  loadSessionsByBookId$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionsByBookId),
      mergeMap((action) => {
        return from(this.sessionService.loadSessions(action.params)).pipe(
          map((res) => SessionActions.loadSessionsByBookIdSuccess({ result: res })),
          catchError((error) => of(SessionActions.loadSessionsByBookIdFailure({ error })))
        )
      })
    )
  });

  loadSessionsByBookIdSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionsByBookIdSuccess),
      tap((action) => {
        console.log('Load sessions by book id success:', action.result);
      })
    )
  }, { dispatch: false });

  loadSessionsByBookIdFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionsByBookIdFailure),
      tap((action) => {
        console.log('Load sessions by book id failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


  // ---------
  // load sessions for calendar
  // ---------
  loadSessionsCalendar$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionsCalendar),
      mergeMap((action) => {
        return from(this.sessionService.loadSessions(action.params)).pipe(
          map((res) => SessionActions.loadSessionsCalendarSuccess({ result: res })),
          catchError((error) => of(SessionActions.loadSessionsCalendarFailure({ error })))
        )
      })
    )
  });

  loadSessionsCalendarSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionsCalendarSuccess),
      tap((action) => {
        console.log('Load sessions calendar success:', action.result);
      })
    )
  }, { dispatch: false });

  loadSessionsCalendarFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionsCalendarFailure),
      tap((action) => {
        console.log('Load sessions calendar failure:', { error: action.error });
      })
    )
  }, { dispatch: false });

}
