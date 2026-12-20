import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { of, throwError } from 'rxjs';
import { AbdGptService } from 'src/app/services/abd-gpt.service';
import { NoteService } from 'src/app/services/note.service';
import { appTestingProviders } from 'src/app/testing/providers';
import { NotesListComponent } from './notes-list.component';

describe('NotesListComponent', () => {
  let fixture: ComponentFixture<NotesListComponent>;
  let getRecap: jasmine.Spy;
  const note = (text: string, page: number) => ({ id: text, text, page, kind: 'note', book_id: 'b1', book_title: 'Dune', created_at: '2026-01-01' });

  beforeEach(async () => {
    await Preferences.set({ key: 'recapConsent', value: 'yes' });
    getRecap = jasmine.createSpy('getRecap').and.returnValue(of({ recap: 'You met Paul.' }));
    TestBed.configureTestingModule({
      imports: [NotesListComponent],
      providers: [...appTestingProviders(),
      { provide: NoteService, useValue: { list: async () => [note('new', 9), note('old', 2)] } },
      { provide: AbdGptService, useValue: { getRecap } }],
    });
    fixture = TestBed.createComponent(NotesListComponent);
    fixture.componentRef.setInput('bookId', 'b1');
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => Preferences.remove({ key: 'recapConsent' }));

  it('reminds the reader from the notes, oldest first', async () => {
    await fixture.componentInstance.whereWasI();
    fixture.detectChanges();
    expect(getRecap).toHaveBeenCalledOnceWith('Dune', [{ kind: 'note', text: 'old', page: 2 }, { kind: 'note', text: 'new', page: 9 }]);
    expect(fixture.nativeElement.textContent).toContain('You met Paul.');
  });

  it('keeps the notes readable when the AI is not available', async () => {
    getRecap.and.returnValue(throwError(() => new Error('offline')));
    await fixture.componentInstance.whereWasI();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("isn't available");
    expect(fixture.nativeElement.textContent).toContain('old');
  });
});
