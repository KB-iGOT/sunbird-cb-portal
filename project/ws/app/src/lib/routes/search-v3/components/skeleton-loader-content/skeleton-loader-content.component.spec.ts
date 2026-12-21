import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SkeletonLoaderContentComponent } from './skeleton-loader-content.component';

describe('SkeletonLoaderContentComponent', () => {
  let component: SkeletonLoaderContentComponent;
  let fixture: ComponentFixture<SkeletonLoaderContentComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [SkeletonLoaderContentComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });
    fixture = TestBed.createComponent(SkeletonLoaderContentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the image placeholder container', () => {
    const el: HTMLElement = fixture.nativeElement;
    const imageContainer = el.querySelector('.course-image-container');
    expect(imageContainer).toBeTruthy();
    expect(imageContainer?.querySelector('ws-widget-skeleton-loader')).toBeTruthy();
  });
});
