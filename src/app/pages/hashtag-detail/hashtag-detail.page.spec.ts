import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { HashtagDetailPage } from './hashtag-detail.page';
import { appTestingProviders } from 'src/app/testing/providers';

describe('HashtagDetailPage', () => {
  let component: HashtagDetailPage;
  let fixture: ComponentFixture<HashtagDetailPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [HashtagDetailPage],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(HashtagDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
