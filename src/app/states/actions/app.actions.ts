import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { AppResponse, Profile } from 'src/app/models/app.model';

export const AppActions = createActionGroup({
  source: 'App',
  events: {
    'Load Apps': props<{ params?: { fromDate?: string; toDate?: string; }; }>(),
    'Load Apps Success': props<{ result: AppResponse }>(),
    'Load Apps Failure': props<{ error: unknown }>(),

    'Load Configs': emptyProps(),
    'Load Configs Success': props<{ result: any }>(),
    'Load Configs Failure': props<{ error: unknown }>(),

    'Update Configs': props<{ updates: Record<string, any> }>(),
    'Update Configs Success': props<{ result: any }>(),
    'Update Configs Failure': props<{ error: unknown }>(),

    'Load Profile': props<{ userId: string }>(),
    'Load Profile Success': props<{ result: any }>(),
    'Load Profile Failure': props<{ error: unknown }>(),

    'Update Profile': props<{ id: string; payload: Profile }>(),
    'Update Profile Success': props<{ result: any }>(),
    'Update Profile Failure': props<{ error: unknown }>(),

    'Load Public Stats': props<{ params: { userId: string, fromDate: string, toDate: string } }>(),
    'Load Public Stats Success': props<{ result: any }>(),
    'Load Public Stats Failure': props<{ error: unknown }>(),
  }
});
