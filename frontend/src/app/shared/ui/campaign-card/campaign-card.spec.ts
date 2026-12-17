import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';

import type { CampaignListItemResponse } from '../../../core/models/campaign.models';
import { CampaignCardComponent } from './campaign-card';

describe('CampaignCardComponent', () => {
  let fixture: ComponentFixture<CampaignCardComponent>;
  let component: CampaignCardComponent;

  function createItem(
    overrides: Partial<CampaignListItemResponse> = {}
  ): CampaignListItemResponse {
    return {
      id: 1,
      title: 'Clean Water',
      summary: 'Bring clean water to a village',
      coverImageUrl: '/uploads/cover.jpg',
      categoryId: 1,
      categoryName: 'Community',
      ownerName: 'Alice',
      goal: 5000,
      raisedAmount: 1200,
      backersCount: 8,
      status: 'Live',
      endDate: '2026-12-31T00:00:00Z',
      percentFunded: 24,
      daysLeft: 10,
      ...overrides,
    };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CampaignCardComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(CampaignCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('campaign', createItem());
    fixture.detectChanges();
  });

  it('shows the cover image when a URL is available', () => {
    const img = fixture.nativeElement.querySelector('img');
    expect(img).toBeTruthy();
    expect(img.getAttribute('alt')).toBe('Clean Water');
  });

  it('falls back to a placeholder when the cover image fails to load', () => {
    const img: HTMLImageElement | null =
      fixture.nativeElement.querySelector('img');
    expect(img).toBeTruthy();

    img!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    const placeholder = fixture.nativeElement.querySelector('.bi-image');
    expect(placeholder).toBeTruthy();
  });

  it('resets the image fallback when the campaign input changes', () => {
    const img: HTMLImageElement | null =
      fixture.nativeElement.querySelector('img');
    img!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();

    fixture.componentRef.setInput(
      'campaign',
      createItem({
        id: 2,
        title: 'New Campaign',
        coverImageUrl: '/uploads/other.jpg',
      })
    );
    fixture.detectChanges();

    const restored = fixture.nativeElement.querySelector('img');
    expect(restored).toBeTruthy();
    expect(restored.getAttribute('alt')).toBe('New Campaign');
  });

  it('shows a placeholder when there is no cover URL', () => {
    fixture.componentRef.setInput(
      'campaign',
      createItem({ coverImageUrl: null })
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.querySelector('.bi-image')).toBeTruthy();
  });
});
