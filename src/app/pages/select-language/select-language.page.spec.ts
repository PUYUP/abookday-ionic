import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { SelectLanguagePage } from './select-language.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('SelectLanguagePage', () => {
  let component: SelectLanguagePage;
  let fixture: ComponentFixture<SelectLanguagePage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SelectLanguagePage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(SelectLanguagePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
