import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { SessionItemComponent } from './session-item.component';
import { appTestingProviders } from 'src/app/testing/providers';

describe('SessionItemComponent', () => {
  let component: SessionItemComponent;
  let fixture: ComponentFixture<SessionItemComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SessionItemComponent],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(SessionItemComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
