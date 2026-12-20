import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { BookCatalogService, FoundBook } from 'src/app/services/book-catalog.service';
import { appTestingProviders } from 'src/app/testing/providers';
import { BookSearchComponent } from './book-search.component';

const book = (title: string): FoundBook => ({ title, author: 'A', year: 2005, pages: 529, cover_id: null });

describe('BookSearchComponent', () => {
  let fixture: ComponentFixture<BookSearchComponent>;
  let component: BookSearchComponent;
  let answers: Record<string, Subject<FoundBook[]>>;
  let scanned: string | null;
  const text = () => { fixture.detectChanges(); return fixture.nativeElement.textContent as string; };

  beforeEach(() => {
    answers = {};
    TestBed.configureTestingModule({
      imports: [BookSearchComponent],
      providers: [...appTestingProviders(), {
        provide: BookCatalogService, useValue: {
          search: (query: string) => answers[query] = new Subject(),
          scanBarcode: async () => scanned,
        }
      }],
    });
    fixture = TestBed.createComponent(BookSearchComponent);
    component = fixture.componentInstance;
  });

  it('searches for the title it is opened with and ignores outdated answers', () => {
    component.query = 'laskar';
    fixture.detectChanges();
    component.search('laskar pelangi');
    answers['laskar pelangi'].next([book('Laskar Pelangi')]);
    answers['laskar'].next([book('Wrong')]);
    expect(text()).toContain('Laskar Pelangi');
    expect(text()).not.toContain('Wrong');
  });

  it('explains an empty result, a full queue and a failure, and can search again', () => {
    fixture.detectChanges();
    component.search('zzzz');
    answers['zzzz'].next([]);
    expect(text()).toContain('No book found');
    component.search('one');
    answers['one'].error({ status: 429 });
    expect(text()).toContain('Many people are searching');
    component.search('two');
    answers['two'].error({ status: 502 });
    expect(text()).toContain("isn't available");
    component.search('three');
    answers['three'].next([book('Bumi')]);
    expect(text()).toContain('Bumi');
  });

  it('searches a scanned ISBN and refuses other barcodes', async () => {
    fixture.detectChanges();
    scanned = '8991234567890';
    await component.scan();
    expect(text()).toContain('not a book barcode');
    scanned = '9786020633176';
    await component.scan();
    expect(answers['9786020633176']).toBeDefined();
  });
});
