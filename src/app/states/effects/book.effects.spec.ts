import { TestBed } from '@angular/core/testing';

import { BookEffects } from './book.effects';
import { appTestingProviders } from 'src/app/testing/providers';

describe('BookEffects', () => {
  let effects: BookEffects;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        BookEffects,
        ...appTestingProviders(),
      ]
    });

    effects = TestBed.inject(BookEffects);
  });

  it('should be created', () => {
    expect(effects).toBeTruthy();
  });
});
