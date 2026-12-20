import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { SpeechEntryPage } from './speech-entry.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('SpeechEntryPage', () => {
  let component: SpeechEntryPage;
  let fixture: ComponentFixture<SpeechEntryPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SpeechEntryPage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(SpeechEntryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
