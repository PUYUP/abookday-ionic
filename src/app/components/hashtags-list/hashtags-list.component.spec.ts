import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { HashtagsListComponent } from './hashtags-list.component';

describe('HashtagsListComponent', () => {
  let component: HashtagsListComponent;
  let fixture: ComponentFixture<HashtagsListComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [HashtagsListComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HashtagsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
