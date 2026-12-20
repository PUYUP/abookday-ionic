import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { HashtagsListComponent } from './hashtags-list.component';
import { appTestingProviders } from 'src/app/testing/providers';

describe('HashtagsListComponent', () => {
  let component: HashtagsListComponent;
  let fixture: ComponentFixture<HashtagsListComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [HashtagsListComponent],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(HashtagsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
