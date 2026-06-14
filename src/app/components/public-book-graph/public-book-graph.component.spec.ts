import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { PublicBookGraphComponent } from './public-book-graph.component';

describe('PublicBookGraphComponent', () => {
  let component: PublicBookGraphComponent;
  let fixture: ComponentFixture<PublicBookGraphComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [PublicBookGraphComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PublicBookGraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
