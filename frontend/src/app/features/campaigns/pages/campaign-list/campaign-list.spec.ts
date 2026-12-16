import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
    totalPages = 1
  ): PagedResult<CampaignListItemResponse> {
    return {
      items,
      totalCount: items.length,
      page,
      pageSize: 12,
      totalPages,
    };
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

  it('loads campaigns and categories on init', () => {
    expect(categoryServiceMock.getAll).toHaveBeenCalled();
    expect(campaignServiceMock.list).toHaveBeenCalled();
    expect(component.state()).toBe('ready');
    expect(component.items().length).toBe(1);
    expect(component.categories().length).toBe(1);
  });

  it('shows empty state when the API returns no items', () => {
    campaignServiceMock.list.mockReturnValue(of(paged([])));
    queryParams.next(convertToParamMap({ search: 'zzz' }));
    fixture.detectChanges();

    expect(component.state()).toBe('empty');
    expect(component.items().length).toBe(0);
  });

  it('shows error state when the list request fails', () => {
    campaignServiceMock.list.mockReturnValue(
      throwError(() => ({ status: 500, message: 'Server error' }))
    );
    queryParams.next(convertToParamMap({ page: '2' }));
    fixture.detectChanges();

    expect(component.state()).toBe('error');
    expect(component.errorDetail().length).toBeGreaterThan(0);
  });

  it('parses status and sort from the URL', () => {
    queryParams.next(
      convertToParamMap({ status: 'Successful', sort: 'MostFunded', page: '3' })
    );
    fixture.detectChanges();

    expect(component.status()).toBe('Successful');
    expect(component.sort()).toBe('MostFunded');
    expect(component.page()).toBe(3);
  });

  it('ignores invalid status values from the URL', () => {
    queryParams.next(convertToParamMap({ status: 'Draft' }));
    fixture.detectChanges();

    expect(component.status()).toBeNull();
  });

  it('navigates with cleared filters when clearFilters is called', () => {
    component.clearFilters();
    expect(routerMock.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: {} })
    );
  });
});
