import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, from, map, mergeMap, of, tap } from 'rxjs';
import { SessionService } from 'src/app/services/session.service';
import { SessionActions } from '../actions/session.actions';
import { SessionResponse } from 'src/app/models/session.model';
import { AbdGptService } from 'src/app/services/abd-gpt.service';
import { Toast } from '@capacitor/toast';
import { AppService } from 'src/app/services/app.service';
import { SupabaseService } from 'src/app/services/supabase.service';
import { BackupService } from 'src/app/services/backup.service';

@Injectable()
export class SessionEffects {

  private actions$ = inject(Actions);
  private sessionService = inject(SessionService);
  private gptService = inject(AbdGptService);
  private appService = inject(AppService);
  private supabaseService = inject(SupabaseService);
  private backupService = inject(BackupService);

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
      tap(async (action) => {
        console.log('Add session success:', { session: action.result });

        const user = await this.supabaseService.getUser();
        if (user) {
          try {
            await this.backupService.syncAll();
          } catch { /* error sudah di-emit lewat progress$ */ }
        }
      })
    )
  }, { dispatch: false });

  addSessionFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.addSessionFailure),
      tap(async ({ error }) => {
        console.log('Add session failure:', { error });
        await Toast.show({
          text: error.message,
          duration: 'short',
          position: 'bottom',
        });
      })
    )
  }, { dispatch: false });


  // --------
  // update session
  // --------
  updateSession$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.updateSession),
      mergeMap((action) => {
        return from(this.sessionService.updateSessionById(action.id, action.updates)).pipe(
          map((res) => SessionActions.updateSessionSuccess({ result: res as SessionResponse, current: action.current })),
          catchError((error) => of(SessionActions.updateSessionFailure({ error })))
        )
      })
    )
  });

  updateSessionSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.updateSessionSuccess),
      tap(async (action) => {
        console.log('Update session success:', action.result);

        const user = await this.supabaseService.getUser();
        if (user) {
          try {
            await this.backupService.syncAll();
          } catch { /* error sudah di-emit lewat progress$ */ }
        }
      })
    )
  }, { dispatch: false });

  updateSessionFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.updateSessionFailure),
      tap(async ({ error }) => {
        console.log('Update session failure:', { error });
        await Toast.show({
          text: error.message,
          duration: 'short',
          position: 'bottom',
        });
      })
    )
  }, { dispatch: false });


  // --------
  // load session by id
  // --------
  loadSessionById$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionById),
      mergeMap((action) => {
        return from(this.sessionService.getSessionById(action.id)).pipe(
          map((res) => SessionActions.loadSessionByIdSuccess({ result: res as SessionResponse })),
          catchError((error) => of(SessionActions.loadSessionByIdFailure({ error })))
        )
      })
    )
  });

  loadSessionByIdSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionByIdSuccess),
      tap((action) => {
        console.log('Load session by id success:', action.result);
      })
    )
  }, { dispatch: false });

  loadSessionByIdFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadSessionByIdFailure),
      tap((action) => {
        console.log('Load session by id failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


  // --------
  // delete session
  // --------
  deleteSession$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.deleteSession),
      mergeMap((action) => {
        return from(this.sessionService.deleteSessionById(action.id)).pipe(
          map((res) => SessionActions.deleteSessionSuccess({ ...action })),
          catchError((error) => of(SessionActions.deleteSessionFailure({ error })))
        )
      })
    )
  });

  deleteSessionSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.deleteSessionSuccess),
      tap((action) => {
        console.log('Delete session success:', action.id);
      })
    )
  }, { dispatch: false });

  deleteSessionFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.deleteSessionFailure),
      tap((action) => {
        console.log('Delete session failure:', { error: action.error });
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


  // ---------
  // gpt book info
  // ---------
  getGPTBookInfo$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.getGPTBookInfo),
      mergeMap((action) => {
        return from(this.gptService.getGptBookInfo(action.content)).pipe(
          map((res) => SessionActions.getGPTBookInfoSuccess({ result: res })),
          catchError((error) => of(SessionActions.getGPTBookInfoFailure({ error })))
        )
      })
    )
  });

  getGPTBookInfoSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.getGPTBookInfoSuccess),
      tap((action) => {
        console.log('Get GPT book info success:', action.result);
      })
    )
  }, { dispatch: false });

  getGPTBookInfoFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.getGPTBookInfoFailure),
      tap((action) => {
        console.log('Get GPT book info failure:', { error: action.error });
      })
    )
  }, { dispatch: false });


  // ----------
  // load streaks
  // ----------
  loadStreaks$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadStreaks),
      mergeMap((action) => {
        return from(this.appService.loadStreaks(action.start_date, action.end_date)).pipe(
          map((res) => SessionActions.loadStreaksSuccess({ result: res })),
          catchError((error) => of(SessionActions.loadStreaksFailure({ error })))
        )
      })
    )
  });

  loadStreaksSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadStreaksSuccess),
      tap((action) => {
        console.log('Load streaks success:', action.result);
      })
    )
  }, { dispatch: false });

  loadStreaksFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(SessionActions.loadStreaksFailure),
      tap((action) => {
        console.log('Load streaks failure:', { error: action.error });
      })
    )
  }, { dispatch: false });

}
