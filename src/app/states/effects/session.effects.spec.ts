import { TestBed } from '@angular/core/testing';

import { SessionEffects } from './session.effects';
import { appTestingProviders } from 'src/app/testing/providers';

describe('SessionEffects', () => {
  let effects: SessionEffects;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        SessionEffects,
        ...appTestingProviders(),
      ]
    });

    effects = TestBed.inject(SessionEffects);
  });

  it('should be created', () => {
    expect(effects).toBeTruthy();
  });
});
