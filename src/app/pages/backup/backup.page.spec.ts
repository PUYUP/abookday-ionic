import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { BackupPage } from './backup.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('BackupPage', () => {
  let component: BackupPage;
  let fixture: ComponentFixture<BackupPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [BackupPage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(BackupPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
