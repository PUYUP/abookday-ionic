import { TestBed } from '@angular/core/testing';

import { AppEffects } from './app.effects';
import { appTestingProviders } from 'src/app/testing/providers';

describe('AppEffects', () => {
  let effects: AppEffects;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AppEffects,
        ...appTestingProviders(),
      ]
    });

    effects = TestBed.inject(AppEffects);
  });

  it('should be created', () => {
    expect(effects).toBeTruthy();
  });
});
