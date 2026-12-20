import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { SessionListComponent } from './session-list.component';
import { appTestingProviders } from 'src/app/testing/providers';

describe('SessionListComponent', () => {
  let component: SessionListComponent;
  let fixture: ComponentFixture<SessionListComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SessionListComponent],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(SessionListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
