import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PublicCalendarComponent } from './public-calendar.component';
import { appTestingProviders } from 'src/app/testing/providers';

describe('PublicCalendarComponent', () => {
  let component: PublicCalendarComponent;
  let fixture: ComponentFixture<PublicCalendarComponent>;

  // not waitForAsync: the calendar keeps a timer running until midnight
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicCalendarComponent],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(PublicCalendarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
