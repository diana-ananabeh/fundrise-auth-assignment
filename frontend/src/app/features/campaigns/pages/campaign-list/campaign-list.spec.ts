import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CampaignListItemResponse } from '../../../../core/models/campaign.models';
import type { CategoryResponse } from '../../../../core/models/category.models';
import type { PagedResult } from '../../../../core/models/paged-result';
import { CampaignService } from '../../services/campaign.service';
import { CategoryService } from '../../services/category.service';
import { CampaignListPage } from './campaign-list';

describe('CampaignListPage', () => {
  let fixture: ComponentFixture<CampaignListPage>;
  let component: CampaignListPage;
  let queryParams: BehaviorSubject<ParamMap>;

  const campaignServiceMock = {
    list: vi.fn(),
  };

  const categoryServiceMock = {
    getAll: vi.fn(),
  };

  const routerMock = {
    navigate: vi.fn().mockResolvedValue(true),
  };

  function createItem(
    overrides: Partial<CampaignListItemResponse> = {}
  ): CampaignListItemResponse {
    return {
      id: 1,
      title: 'Clean Water',
      summary: 'Bring clean water to a village',
      coverImageUrl: null,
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

  function paged(
    items: CampaignListItemResponse[],
    page = 1,
    totalPages = 1,
    totalCount?: number
  ): PagedResult<CampaignListItemResponse> {
    return {
      items,
      totalCount: totalCount ?? items.length,
      page,
      pageSize: 12,
      totalPages,
    };
  }

  function setQuery(params: Record<string, string>): void {
    queryParams.next(convertToParamMap(params));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    queryParams = new BehaviorSubject<ParamMap>(convertToParamMap({}));
    campaignServiceMock.list.mockReset();
    categoryServiceMock.getAll.mockReset();
    routerMock.navigate.mockReset().mockResolvedValue(true);

    categoryServiceMock.getAll.mockReturnValue(
      of([{ id: 1, name: 'Community' }] as CategoryResponse[])
    );
    campaignServiceMock.list.mockReturnValue(of(paged([createItem()])));

    await TestBed.configureTestingModule({
      imports: [CampaignListPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParams.asObservable(),
            snapshot: {
              get queryParamMap() {
                return queryParams.value;
              },
            },
          },
        },
        { provide: Router, useValue: routerMock },
        { provide: CampaignService, useValue: campaignServiceMock },
        { provide: CategoryService, useValue: categoryServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CampaignListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads campaigns and categories on init exactly once', () => {
    expect(categoryServiceMock.getAll).toHaveBeenCalledTimes(1);
    expect(campaignServiceMock.list).toHaveBeenCalledTimes(1);
    expect(component.state()).toBe('ready');
    expect(component.items().length).toBe(1);
    expect(component.categories().length).toBe(1);
  });

  it('shows empty state when the API returns no items', () => {
    campaignServiceMock.list.mockReturnValue(of(paged([])));
    setQuery({ search: 'zzz' });

    expect(component.state()).toBe('empty');
    expect(component.items().length).toBe(0);
  });

  it('shows error state when the list request fails', () => {
    campaignServiceMock.list.mockReturnValue(
      throwError(() => ({ status: 500, message: 'Server error' }))
    );
    setQuery({ page: '2' });

    expect(component.state()).toBe('error');
    expect(component.errorDetail().length).toBeGreaterThan(0);
  });

  it('parses status and sort from the URL', () => {
    setQuery({ status: 'Successful', sort: 'MostFunded', page: '3' });

    expect(component.status()).toBe('Successful');
    expect(component.sort()).toBe('MostFunded');
    expect(component.page()).toBe(3);
  });

  it('ignores invalid status values from the URL', () => {
    setQuery({ status: 'Draft' });

    expect(component.status()).toBeNull();
  });

  it('navigates with cleared filters when clearFilters is called', () => {
    component.clearFilters();
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: {} })
    );
  });

  it('debounces search by 300 ms before updating the URL', () => {
    vi.useFakeTimers();
    routerMock.navigate.mockClear();
    component.onSearchInput('water');

    vi.advanceTimersByTime(299);
    expect(routerMock.navigate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: expect.objectContaining({ search: 'water', page: null }),
      })
    );
  });

  it('cancels a stale search when a newer term is typed', () => {
    vi.useFakeTimers();
    routerMock.navigate.mockClear();
    component.onSearchInput('wa');
    vi.advanceTimersByTime(100);
    component.onSearchInput('water');
    vi.advanceTimersByTime(300);

    expect(routerMock.navigate).toHaveBeenCalledTimes(1);
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: expect.objectContaining({ search: 'water' }),
      })
    );
  });

  it('cancels a pending debounced search when filters are cleared', () => {
    vi.useFakeTimers();
    routerMock.navigate.mockClear();
    component.onSearchInput('water');
    vi.advanceTimersByTime(100);
    component.clearFilters();
    vi.advanceTimersByTime(300);

    const searchNavigations = routerMock.navigate.mock.calls.filter(
      (call) => call[1]?.queryParams?.search === 'water'
    );
    expect(searchNavigations).toHaveLength(0);
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: {} })
    );
  });

  it('cancels a pending search when browser history restores URL filters', () => {
    vi.useFakeTimers();
    routerMock.navigate.mockClear();

    // User starts typing a new search.
    component.onSearchInput('water');
    vi.advanceTimersByTime(100);

    // Browser Back restores previous filters before the debounce fires.
    setQuery({ status: 'Successful', sort: 'MostFunded' });
    expect(component.searchDraft).toBe('');

    vi.advanceTimersByTime(300);

    // Stale search must not overwrite the restored URL state.
    const searchNavigations = routerMock.navigate.mock.calls.filter(
      (call) => call[1]?.queryParams?.search === 'water'
    );
    expect(searchNavigations).toHaveLength(0);
  });

  it('allows searching the same term again after clearing filters', () => {
    vi.useFakeTimers();
    setQuery({ search: 'water' });
    routerMock.navigate.mockClear();

    component.clearFilters();
    setQuery({});
    routerMock.navigate.mockClear();

    component.onSearchInput('water');
    vi.advanceTimersByTime(300);

    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: expect.objectContaining({ search: 'water' }),
      })
    );
  });

  it('resets page to 1 when a filter changes', () => {
    routerMock.navigate.mockClear();
    component.onStatusChange('Live');

    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: expect.objectContaining({
          status: 'Live',
          page: null,
        }),
      })
    );
  });

  it('requests the next page when pagination changes', () => {
    routerMock.navigate.mockClear();
    component.onPageChange(2);

    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: expect.objectContaining({ page: '2' }),
      })
    );
  });

  it('corrects an out-of-range page using an empty items response and replaceUrl', async () => {
    // Realistic API: empty items when page is past the end, but totalPages > 0.
    campaignServiceMock.list.mockReturnValue(
      of({
        items: [],
        totalCount: 30,
        page: 999,
        pageSize: 12,
        totalPages: 3,
      })
    );
    routerMock.navigate.mockClear().mockResolvedValue(true);

    setQuery({ page: '999' });

    // Allow the navigate promise to settle.
    await Promise.resolve();
    await Promise.resolve();

    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: expect.objectContaining({ page: '3' }),
        replaceUrl: true,
      })
    );
    // Still loading until the corrected page is fetched.
    expect(component.state()).toBe('loading');
    expect(component.totalPages()).toBe(3);
    expect(component.totalCount()).toBe(30);
  });

  it('loads the corrected page after out-of-range navigation', async () => {
    const page3Items = [
      createItem({ id: 10, title: 'Page 3 Campaign' }),
    ];

    campaignServiceMock.list
      .mockReturnValueOnce(
        of({
          items: [],
          totalCount: 30,
          page: 999,
          pageSize: 12,
          totalPages: 3,
        })
      )
      .mockReturnValueOnce(of(paged(page3Items, 3, 3, 30)));

    routerMock.navigate.mockImplementation(async (_commands, extras) => {
      // Simulate the router applying the corrected query params.
      const page = extras?.queryParams?.page;
      if (page) {
        queryParams.next(convertToParamMap({ page: String(page) }));
      }
      return true;
    });

    setQuery({ page: '999' });
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(component.state()).toBe('ready');
    expect(component.page()).toBe(3);
    expect(component.items()[0]?.title).toBe('Page 3 Campaign');
  });

  it('leaves loading when out-of-range correction navigation fails', async () => {
    campaignServiceMock.list.mockReturnValue(
      of({
        items: [],
        totalCount: 12,
        page: 5,
        pageSize: 12,
        totalPages: 1,
      })
    );
    routerMock.navigate.mockResolvedValue(false);

    setQuery({ page: '5' });
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();

    expect(component.state()).toBe('empty');
    expect(component.items()).toEqual([]);
  });

  it('does not redirect when the result set is empty', () => {
    campaignServiceMock.list.mockReturnValue(of(paged([], 5, 0, 0)));
    routerMock.navigate.mockClear();

    setQuery({ page: '5', search: 'nothing' });

    expect(component.state()).toBe('empty');
    const pageFixes = routerMock.navigate.mock.calls.filter(
      (call) =>
        call[1]?.queryParams?.page != null &&
        call[1]?.queryParams?.page !== '5'
    );
    expect(pageFixes).toHaveLength(0);
  });

  it('retries the list request after an API error', () => {
    campaignServiceMock.list
      .mockReturnValueOnce(
        throwError(() => ({ status: 500, message: 'Server error' }))
      )
      .mockReturnValueOnce(of(paged([createItem()])));

    setQuery({ page: '1' });
    expect(component.state()).toBe('error');

    const callsBefore = campaignServiceMock.list.mock.calls.length;
    component.retry();
    fixture.detectChanges();

    expect(campaignServiceMock.list.mock.calls.length).toBeGreaterThan(
      callsBefore
    );
    expect(component.state()).toBe('ready');
  });

  it('passes the correct API parameters for all filters', () => {
    campaignServiceMock.list.mockClear();
    setQuery({
      search: 'school',
      categoryId: '2',
      status: 'Failed',
      endingSoon: 'true',
      sort: 'EndingSoon',
      page: '2',
    });

    expect(campaignServiceMock.list).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'school',
        categoryId: 2,
        status: 'Failed',
        endingSoon: true,
        sort: 'EndingSoon',
        page: 2,
        pageSize: 12,
      })
    );
  });

  it('cancels a slow in-flight list request when query params change', () => {
    const first$ = new Subject<PagedResult<CampaignListItemResponse>>();
    const second = paged([createItem({ id: 2, title: 'Second' })]);

    campaignServiceMock.list
      .mockReturnValueOnce(first$.asObservable())
      .mockReturnValueOnce(of(second));

    setQuery({ search: 'one' });
    expect(component.state()).toBe('loading');

    setQuery({ search: 'two' });
    first$.next(paged([createItem({ id: 99, title: 'Stale' })]));
    first$.complete();
    fixture.detectChanges();

    expect(component.items()[0]?.title).toBe('Second');
    expect(component.items()[0]?.id).toBe(2);
  });

  it('shows only discovery content, not homepage marketing sections', () => {
    const root = fixture.nativeElement as HTMLElement;

    for (const selector of [
      'app-hw-hero',
      'app-hw-stats-band',
      'app-hw-featured-campaign',
      'app-hw-how-it-works',
      'app-hw-cta-banner',
    ]) {
      expect(root.querySelector(selector)).toBeNull();
    }
    expect(root.querySelector('h1')).not.toBeNull();
    for (const id of ['#cl-search', '#cl-status', '#cl-sort', '#cl-ending-soon']) {
      expect(root.querySelector(id)).not.toBeNull();
    }
    expect(root.querySelectorAll('app-campaign-card').length).toBe(1);
  });

  it('restores the filter controls from a shared URL', async () => {
    setQuery({
      search: 'water',
      categoryId: '1',
      status: 'Successful',
      sort: 'MostFunded',
      endingSoon: 'true',
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const value = (id: string) => root.querySelector<HTMLInputElement>(id)!.value;

    expect(value('#cl-search')).toBe('water');
    expect(value('#cl-status')).toBe('Successful');
    expect(value('#cl-sort')).toBe('MostFunded');
    expect(root.querySelector<HTMLInputElement>('#cl-ending-soon')!.checked).toBe(true);
    const chip = Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Community'
    )!;
    expect(chip.classList).toContain('btn-success');
  });
});
