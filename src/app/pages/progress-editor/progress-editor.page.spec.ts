import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { ProgressEditorPage } from './progress-editor.page';

describe('ProgressEditorPage', () => {
  let component: ProgressEditorPage;
  let fixture: ComponentFixture<ProgressEditorPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ProgressEditorPage],
    }).compileComponents();

    fixture = TestBed.createComponent(ProgressEditorPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
