import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { Book } from 'src/app/db/models/book.model';
import { BookItemComponent } from './book-item.component';
import { appTestingProviders } from 'src/app/testing/providers';

describe('BookItemComponent', () => {
  let component: BookItemComponent;
  let fixture: ComponentFixture<BookItemComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [BookItemComponent],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(BookItemComponent);
    component = fixture.componentInstance;
    component.book = { id: 'b1', title: 'Laskar Pelangi', pages: 100, progress: 40, last_read_page: 40, seconds_read: 600, progress_bar_color: '#a7e6ff' } as Book;
    fixture.detectChanges();
  }));

  it('shows the book', () => {
    expect(fixture.nativeElement.textContent).toContain('Laskar Pelangi');
  });
});
