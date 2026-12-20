import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { BookGraphComponent } from './book-graph.component';
import { appTestingProviders } from 'src/app/testing/providers';

describe('BookGraphComponent', () => {
  let component: BookGraphComponent;
  let fixture: ComponentFixture<BookGraphComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [BookGraphComponent],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(BookGraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
