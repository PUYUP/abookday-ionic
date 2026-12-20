import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { BookEditorPage } from './book-editor.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('BookEditorPage', () => {
  let component: BookEditorPage;
  let fixture: ComponentFixture<BookEditorPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [BookEditorPage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(BookEditorPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
