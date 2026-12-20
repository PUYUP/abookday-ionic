import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { RestorePage } from './restore.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('RestorePage', () => {
  let component: RestorePage;
  let fixture: ComponentFixture<RestorePage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [RestorePage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(RestorePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
