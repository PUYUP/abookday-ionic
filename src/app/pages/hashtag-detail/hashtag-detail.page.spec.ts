import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { HashtagDetailPage } from './hashtag-detail.page';

describe('HashtagDetailPage', () => {
  let component: HashtagDetailPage;
  let fixture: ComponentFixture<HashtagDetailPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [HashtagDetailPage],
    }).compileComponents();

    fixture = TestBed.createComponent(HashtagDetailPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
