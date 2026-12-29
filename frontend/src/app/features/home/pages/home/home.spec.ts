import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../../environments/environment';
import { HwStatsBandComponent } from '../../components/hw-stats-band/hw-stats-band.component';
import { HomePage } from './home';

const STATS_URL = `${environment.apiUrl}/stats/public`;
const CATEGORIES_URL = `${environment.apiUrl}/categories`;
const CAMPAIGNS_URL = `${environment.apiUrl}/campaigns`;

const STATS = {
  publicCampaigns: 40,
  liveCampaigns: 25,
  successfulCampaigns: 10,
  totalRaised: 98765,
  totalBackers: 321,
  averageFundedPercent: 47.5,
};

const campaign = (id: number) => ({
  id,
  title: `Campaign ${id}`,
  summary: 'Summary',
  coverImageUrl: '/uploads/cover.jpg',
  categoryId: 1,
  categoryName: 'Health',
  ownerName: 'Owner',
  goal: 100,
  raisedAmount: 50,
  backersCount: 2,
  status: 'Live' as const,
  endDate: null,
  percentFunded: 50,
  daysLeft: 3,
});

const page = (ids: number[]) => ({
  items: ids.map(campaign),
  page: 1,
  pageSize: 3,
  totalCount: ids.length,
  totalPages: ids.length ? 1 : 0,
});

describe('HomePage', () => {
  let fixture: ComponentFixture<HomePage>;
  let http: HttpTestingController;
  let root: HTMLElement;

  const list = (endingSoon: boolean): TestRequest =>
    http.expectOne(
      (r) => r.url === CAMPAIGNS_URL && r.params.has('endingSoon') === endingSoon,
    );
  const section = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

  function flushStories(): void {
    for (const req of http.match((r) => /\/campaigns\/\d+\/(comments|updates)$/.test(r.url))) {
      req.flush({ items: [], page: 1, pageSize: 1, totalCount: 0, totalPages: 0 });
    }
  }

  function flushAll(ids: number[] = [1, 2, 3, 4]): void {
    http.expectOne(STATS_URL).flush(STATS);
    http.expectOne(CATEGORIES_URL).flush([{ id: 7, name: 'Education' }]);
    list(false).flush(page(ids));
    list(true).flush(page(ids.slice(0, 1)));
    fixture.detectChanges();
    flushStories();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    root = fixture.nativeElement as HTMLElement;
  });


  afterEach(() => {
    flushStories();
    http.verify();
  });

  it('shows a loading state per section before the API answers', () => {
    for (const id of ['home-stats', 'home-categories', 'home-most-funded', 'home-ending-soon']) {
      expect(section(id).querySelector('[aria-busy="true"]')).not.toBeNull();
    }
    expect(root.querySelector('.float-card-1')).toBeNull();
    flushAll();
  });

  it('takes platform totals from the public stats endpoint, not a campaign page', () => {
    flushAll();

    const band = fixture.debugElement.query(By.directive(HwStatsBandComponent))
      .componentInstance as HwStatsBandComponent;
    expect(band.targetCampaigns()).toBe(40);
    expect(band.targetBackers()).toBe(321);
    expect(band.targetRaised()).toBe(98765);
    expect(band.targetAvgFunded()).toBe(47.5);
  });

  it('requests live most-funded and ending-soon rows', () => {
    http.expectOne(STATS_URL).flush(STATS);
    http.expectOne(CATEGORIES_URL).flush([]);
    const top = list(false);
    const soon = list(true);

    expect(top.request.params.get('sort')).toBe('MostFunded');
    expect(top.request.params.get('status')).toBe('Live');
    expect(soon.request.params.get('sort')).toBe('EndingSoon');
    expect(soon.request.params.get('endingSoon')).toBe('true');
    top.flush(page([]));
    soon.flush(page([]));
  });

  it('renders category links, a featured campaign and both rows', () => {
    flushAll();

    expect(section('home-categories').querySelector('a')!.getAttribute('href')).toBe(
      '/campaigns?categoryId=7',
    );
    expect(section('home-most-funded').querySelector('app-hw-featured-campaign')!.textContent).toContain(
      'Campaign 1',
    );
    expect(section('home-most-funded').querySelectorAll('app-campaign-card').length).toBe(3);
    expect(section('home-ending-soon').querySelectorAll('app-campaign-card').length).toBe(1);
    expect(root.querySelector('app-hw-featured-campaign img')!.getAttribute('src')).toBe(
      `${environment.apiOrigin}/uploads/cover.jpg`,
    );
    expect(root.querySelectorAll('a[href^="#"]').length).toBe(0);
  });

  it('shows empty states when there is nothing to list', () => {
    http.expectOne(STATS_URL).flush(STATS);
    http.expectOne(CATEGORIES_URL).flush([]);
    list(false).flush(page([]));
    list(true).flush(page([]));
    fixture.detectChanges();

    expect(section('home-categories').textContent).toContain('No categories yet');
    expect(section('home-most-funded').textContent).toContain('No live campaigns yet');
    expect(section('home-ending-soon').textContent).toContain('No campaigns are ending soon');
  });

  it('keeps the other sections when stats fail, and can retry', () => {
    http.expectOne(STATS_URL).flush('x', { status: 500, statusText: 'Error' });
    http.expectOne(CATEGORIES_URL).flush([{ id: 7, name: 'Education' }]);
    list(false).flush(page([1]));
    list(true).flush(page([]));
    fixture.detectChanges();
    flushStories();

    expect(section('home-stats').querySelector('[role="alert"]')).not.toBeNull();
    expect(section('home-categories').textContent).toContain('Education');

    section('home-stats').querySelector('button')!.click();
    http.expectOne(STATS_URL).flush(STATS);
    fixture.detectChanges();

    expect(section('home-stats').querySelector('app-hw-stats-band')).not.toBeNull();
  });
});
