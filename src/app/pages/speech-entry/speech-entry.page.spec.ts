import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { SpeechEntryPage } from './speech-entry.page';

describe('SpeechEntryPage', () => {
  let component: SpeechEntryPage;
  let fixture: ComponentFixture<SpeechEntryPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SpeechEntryPage],
    }).compileComponents();

    fixture = TestBed.createComponent(SpeechEntryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
