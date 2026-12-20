import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { PublicProfilePage } from './public-profile.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('PublicProfilePage', () => {
  let component: PublicProfilePage;
  let fixture: ComponentFixture<PublicProfilePage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [PublicProfilePage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(PublicProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
