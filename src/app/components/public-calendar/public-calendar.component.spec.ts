import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { PublicCalendarComponent } from './public-calendar.component';

describe('PublicCalendarComponent', () => {
  let component: PublicCalendarComponent;
  let fixture: ComponentFixture<PublicCalendarComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [PublicCalendarComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PublicCalendarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
