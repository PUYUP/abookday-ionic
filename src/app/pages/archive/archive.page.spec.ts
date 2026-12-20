import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ArchivePage } from './archive.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('ArchivePage', () => {
  let component: ArchivePage;
  let fixture: ComponentFixture<ArchivePage>;

  // not waitForAsync: the calendar keeps a timer running until midnight
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ArchivePage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(ArchivePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
