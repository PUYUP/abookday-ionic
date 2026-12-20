import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, filter, from, map, mergeMap, of, tap } from 'rxjs';
import { AppService } from 'src/app/services/app.service';
import { AppActions } from '../actions/app.actions';
import { SupabaseService } from 'src/app/services/supabase.service';
import { BackupService } from 'src/app/services/backup.service';
import { Toast } from '@capacitor/toast';

@Injectable()
export class AppEffects {

  private actions$ = inject(Actions);
  private appService = inject(AppService);
  private supabaseService = inject(SupabaseService);
  private backupService = inject(BackupService);

  // every failed action ends up here, so single effects don't need to log
  logFailures$ = createEffect(() => {
    return this.actions$.pipe(
      filter((action: any) => action.type.endsWith('Failure')),
      tap((action) => console.error(action.type, action.error))
    )
  }, { dispatch: false });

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
      tap(() => this.backupService.autoSync())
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

  updateProfileFailure$ = createEffect(() => {
    return this.actions$.pipe(
      ofType(AppActions.updateProfileFailure),
      tap(async (action: any) => {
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

}
