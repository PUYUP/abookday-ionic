import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Tab1PageModule } from './tab1.module';
import { Tab1Page } from './tab1.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('Tab1Page', () => {
  let component: Tab1Page;
  let fixture: ComponentFixture<Tab1Page>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: appTestingProviders(),
      imports: [Tab1PageModule]
    }).compileComponents();

    fixture = TestBed.createComponent(Tab1Page);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
