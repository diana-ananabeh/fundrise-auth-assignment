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

  it('preserves the campaign details link', () => {
    const link = fixture.nativeElement.querySelector('a');
    expect(link.getAttribute('href')).toBe('/campaigns/1');
    expect(fixture.nativeElement.querySelectorAll('a').length).toBe(1);
  });

  it('preserves campaign category, owner and backer count', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Community');
    expect(text).toContain('Alice');
    expect(text).toContain('8 backers');
  });

  it('displays actual overfunding percentage with a capped progress bar', () => {
    fixture.componentRef.setInput('campaign', createItem({
      raisedAmount: 6000,
      percentFunded: 120
    }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('120%');
    const bar = fixture.nativeElement.querySelector('.progress-bar');
    expect(bar.style.width).toBe('100%');
  });

  it('uses dedicated layout classes for long campaign content', () => {
    fixture.componentRef.setInput('campaign', createItem({
      title: 'Long campaign title '.repeat(20),
      summary: 'Long campaign summary '.repeat(30)
    }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.campaign-title')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.campaign-summary')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.campaign-cover')).toBeTruthy();
  });

  it('preserves the ended label for successful and failed campaigns', () => {
    for (const status of ['Successful', 'Failed'] as const) {
      fixture.componentRef.setInput('campaign', createItem({ status }));
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain('Ended');
    }
  });
});
