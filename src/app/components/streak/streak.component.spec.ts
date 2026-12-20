import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Action } from '@ngrx/store';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { format } from 'date-fns';
import { Subject } from 'rxjs';
import { AppActions } from 'src/app/states/actions/app.actions';
import { BookActions } from 'src/app/states/actions/book.actions';
import { initialState as app } from 'src/app/states/reducers/app.reducer';
import { initialState as session } from 'src/app/states/reducers/session.reducer';

import { StreakComponent } from './streak.component';

describe('StreakComponent', () => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const loadToday = AppActions.loadApps({ params: { fromDate: today, toDate: today } });
  let actions$: Subject<Action>;
  let dispatch: jasmine.Spy;

  beforeEach(() => {
    actions$ = new Subject();
    TestBed.configureTestingModule({
      imports: [StreakComponent],
      providers: [
        provideRouter([]),
        provideMockActions(() => actions$),
        provideMockStore({ initialState: { app, session } }),
      ],
    });
    dispatch = spyOn(TestBed.inject(MockStore), 'dispatch');
    TestBed.createComponent(StreakComponent).detectChanges();
  });

  it('loads only today for the daily target', () => {
    expect(dispatch).toHaveBeenCalledWith(loadToday);
  });

  it('reloads the totals after a book is deleted', () => {
    dispatch.calls.reset();
    actions$.next(BookActions.deleteBookSuccess({ id: 'b1' }));
    expect(dispatch).toHaveBeenCalledWith(loadToday);
  });
});
