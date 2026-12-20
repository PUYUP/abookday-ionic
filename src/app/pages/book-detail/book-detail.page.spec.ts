import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { BookDetailPage } from './book-detail.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('BookDetailPage', () => {
  let component: BookDetailPage;
  let fixture: ComponentFixture<BookDetailPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [BookDetailPage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(BookDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
