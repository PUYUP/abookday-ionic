import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { ArchivePage } from './archive.page';

describe('ArchivePage', () => {
  let component: ArchivePage;
  let fixture: ComponentFixture<ArchivePage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ArchivePage],
    }).compileComponents();

    fixture = TestBed.createComponent(ArchivePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
