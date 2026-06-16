import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, from, map, mergeMap, of, switchMap, tap } from 'rxjs';
import { AppService } from 'src/app/services/app.service';
import { AppActions } from '../actions/app.actions';
import { SupabaseService } from 'src/app/services/supabase.service';
import { BackupService } from 'src/app/services/backup.service';
import { Network } from '@capacitor/network';
import { Toast } from '@capacitor/toast';

@Injectable()
export class AppEffects {

  private actions$ = inject(Actions);
  private appService = inject(AppService);
  private supabaseService = inject(SupabaseService);
  private backupService = inject(BackupService);

  loadApps$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AppActions.loadApps),
      mergeMap((params) => {
        return from(this.appService.loadAppData(params.params?.fromDate, params.params?.toDate)).pipe(
          map((result) => AppActions.loadAppsSuccess({ result })),
          catchError((error) => of(AppActions.loadAppsFailure({ error })))
        )
      })
    )
  );

  loadAppsSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.loadAppsSuccess),
      tap((action) => {
        console.log('Load apps success:', action.result);
      })
    )
  }, { dispatch: false });

  loadAppsFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.loadAppsFailure),
      tap((action) => {
        console.log('Load apps failure:', action.error);
      })
    )
  }, { dispatch: false });


  // --------
  // load configs
  // --------
  loadConfigs$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AppActions.loadConfigs),
      mergeMap(() => {
        return from(this.appService.loadConfigs()).pipe(
          map((result) => AppActions.loadConfigsSuccess({ result })),
          catchError((error) => of(AppActions.loadConfigsFailure({ error })))
        )
      })
    )
  );

  loadConfigsSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.loadConfigsSuccess),
      tap((action) => {
        console.log('Load configs success:', action.result);
      })
    )
  }, { dispatch: false });

  loadConfigsFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.loadConfigsFailure),
      tap((action) => {
        console.log('Load configs failure:', action.error);
      })
    )
  }, { dispatch: false });


  // -----------
  // update configs
  // -----------
  updateConfigs$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AppActions.updateConfigs),
      mergeMap((action) => {
        return from(this.appService.updateConfigs(action.updates)).pipe(
          map((result) => AppActions.updateConfigsSuccess({ result })),
          catchError((error) => of(AppActions.updateConfigsFailure({ error })))
        )
      })
    )
  );

  updateConfigsSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.updateConfigsSuccess),
      tap(async (action) => {
        console.log('Update configs success:', action.result);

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

  updateConfigsFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.updateConfigsFailure),
      tap((action) => {
        console.log('Update configs failure:', action.error);
      })
    )
  }, { dispatch: false });


  // ----------
  // load profile
  // ----------
  loadProfile$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AppActions.loadProfile),
      mergeMap((action) => {
        return from(
          this.supabaseService.client.from('profiles').select('*').eq('id', action.userId).single()
        ).pipe(
          map((result) => AppActions.loadProfileSuccess({ result })),
          catchError((error) => of(AppActions.loadProfileFailure({ error })))
        )
      })
    )
  );

  loadProfileSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.loadProfileSuccess),
      tap((action) => {
        console.log('Load profile success:', action.result);
      })
    )
  }, { dispatch: false });

  loadProfileFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.loadProfileFailure),
      tap((action) => {
        console.log('Load profile failure:', action.error);
      })
    )
  }, { dispatch: false });


  // ----------
  // update profile
  // ----------
  updateProfile$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AppActions.updateProfile),
      mergeMap(({ id, payload }) => {
        return from(
          (async () => {
            const { data, error } = await this.supabaseService.client
              .from('profiles')
              .update(payload)
              .eq('id', id)
              .select();

            if (error) throw error;

            return data;
          })()
        ).pipe(
          map((data) => AppActions.updateProfileSuccess({ result: { data: data?.[0] } })),
          catchError((error) => of(AppActions.updateProfileFailure({ error })))
        );
      })
    )
  );

  updateProfileSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.updateProfileSuccess),
      tap((action) => {
        console.log('Update profile success:', action.result);
      })
    )
  }, { dispatch: false });

  updateProfileFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.updateProfileFailure),
      tap(async (action: any) => {
        console.log('Update profile failure:', action.error);
        const code = action.error.code;
        if (code === '23505') {
          await Toast.show({
            text: 'Username already taken',
            duration: 'short',
          });
        } else {
          await Toast.show({
            text: 'Failed to update profile',
            duration: 'short',
          });
        }
      })
    )
  }, { dispatch: false });


  // ---------
  // load public stats
  // ---------
  loadPublicStats$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AppActions.loadPublicStats),
      mergeMap(({ params }) => {
        return from(
          (async () => {
            const { data, error } = await this.supabaseService.client
              .rpc('get_stats', {
                p_user_id: params.userId,
                p_start_date: params.fromDate,
                p_end_date: params.toDate
              });

            if (error) throw error;

            return data;
          })()
        ).pipe(
          map((data) => AppActions.loadPublicStatsSuccess({ result: data?.[0] })),
          catchError((error) => of(AppActions.loadPublicStatsFailure({ error })))
        );
      })
    )
  );

  loadPublicStatsSuccess$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.loadPublicStatsSuccess),
      tap((action) => {
        console.log('Load public stats success:', action.result);
      })
    )
  }, { dispatch: false });

  loadPublicStatsFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.loadPublicStatsFailure),
      tap((action) => {
        console.log('Load public stats failure:', action.error);
      })
    )
  }, { dispatch: false });

}
