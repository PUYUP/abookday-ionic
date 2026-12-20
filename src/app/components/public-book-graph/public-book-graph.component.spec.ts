import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { PublicBookGraphComponent } from './public-book-graph.component';
import { appTestingProviders } from 'src/app/testing/providers';

describe('PublicBookGraphComponent', () => {
  let component: PublicBookGraphComponent;
  let fixture: ComponentFixture<PublicBookGraphComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [PublicBookGraphComponent],
      providers: appTestingProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(PublicBookGraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
