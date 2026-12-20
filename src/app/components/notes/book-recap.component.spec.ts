import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { of, throwError } from 'rxjs';
import { AbdGptService } from 'src/app/services/abd-gpt.service';
import { appTestingProviders } from 'src/app/testing/providers';
import { BookRecapComponent } from './book-recap.component';

describe('BookRecapComponent', () => {
  let fixture: ComponentFixture<BookRecapComponent>;
  let getRecap: jasmine.Spy;
  const note = (text: string, page: number | null) => ({ id: text, text, page, kind: 'note', to_page: 30, format: 'paperback' });

  beforeEach(async () => {
    await Preferences.set({ key: 'recapConsent', value: 'yes' });
    getRecap = jasmine.createSpy('getRecap').and.returnValue(of({ recap: 'You met Paul.' }));
    TestBed.configureTestingModule({
      imports: [BookRecapComponent],
      providers: [...appTestingProviders(),
      { provide: AbdGptService, useValue: { getRecap } }],
    });
    fixture = TestBed.createComponent(BookRecapComponent);
    fixture.componentRef.setInput('title', 'Dune');
    fixture.componentRef.setInput('notes', [note('new', null), note('old', 2)]);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => Preferences.remove({ key: 'recapConsent' }));

  it('reminds the reader from the notes, oldest first', async () => {
    await fixture.componentInstance.whereWasI();
    fixture.detectChanges();
    expect(getRecap).toHaveBeenCalledOnceWith('Dune', [{ kind: 'note', text: 'old', page: 2 }, { kind: 'note', text: 'new', page: 30 }]);
    expect(fixture.nativeElement.textContent).toContain('You met Paul.');
  });

  it('says so when the AI is not available', async () => {
    getRecap.and.returnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.whereWasI();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("isn't available");
  });
});
