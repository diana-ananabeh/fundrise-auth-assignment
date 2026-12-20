import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../../core/auth/auth.service';
import type {
  CampaignDetailsResponse,
  CampaignResponse,
  CampaignDetailsTierResponse,
} from '../../../../core/models/campaign.models';
import type { Role } from '../../../../core/models/role';
import { PledgesService } from '../../../pledges/services/pledges.service';
import { CampaignService } from '../../services/campaign.service';
import { CampaignDetailsPage } from './campaign-details';

describe('CampaignDetailsPage', () => {
  let fixture: ComponentFixture<CampaignDetailsPage>;
  let component: CampaignDetailsPage;
  let routeParams: BehaviorSubject<ParamMap>;

  const campaignServiceMock = {
    getDetails: vi.fn(),
    getById: vi.fn(),
  };

  const authMock = {
    session: vi.fn((): { id: number } | null => null),
    isLoggedIn: vi.fn(() => false),
    role: vi.fn((): Role | null => null),
  };

  function createCampaign(
    overrides: Partial<CampaignDetailsResponse> = {},
  ): CampaignDetailsResponse {
    return {
      id: 1,
      title: 'Test Campaign',
      summary: 'A test campaign summary',
      story: 'A test campaign story',
      coverImageUrl: null,
      categoryId: 1,
      categoryName: 'Education',
      ownerName: 'Test Owner',
      ownerId: 7,
      goal: 1000,
      raisedAmount: 500,
      backersCount: 10,
      status: 'Live',
      endDate: '2026-12-31T00:00:00Z',
      rewardTiers: [],
      updates: [],
      isFollowing: false,
      percentFunded: 50,
      daysLeft: 5,
      ...overrides,
    };
  }

  function createTier(
    overrides: Partial<CampaignDetailsTierResponse> = {},
  ): CampaignDetailsTierResponse {
    return {
      id: 1,
      title: 'Supporter',
      description: 'A supporter reward',
      minAmount: 25,
      limit: 10,
      claimedCount: 5,
      placesLeft: 5,
      ...overrides,
    };
  }

  function createDecisionResponse(reason: string | null): CampaignResponse {
    return {
      id: 1,
      title: 'Test Campaign',
      summary: 'Summary',
      story: 'Story',
      categoryId: 1,
      goal: 1000,
      durationDays: 30,
      coverImageUrl: null,
      status: 'Rejected',
      createdAt: '2026-01-01T00:00:00Z',
      submittedAt: null,
      launchedAt: null,
      endDate: null,
      decisionReason: reason,
      raisedAmount: 0,
      backersCount: 0,
      categoryName: 'Education',
      percentFunded: 0,
    };
  }

  beforeEach(async () => {
    vi.resetAllMocks();

    routeParams = new BehaviorSubject(convertToParamMap({ id: '1' }));

    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign()));

    campaignServiceMock.getById.mockReturnValue(of(createDecisionResponse(null)));

    authMock.session.mockReturnValue(null);
    authMock.isLoggedIn.mockReturnValue(false);
    authMock.role.mockReturnValue(null);

    await TestBed.configureTestingModule({
      imports: [CampaignDetailsPage],
      providers: [
        provideRouter([]),
        {
          provide: PledgesService,
          useValue: {
            createPledge: vi.fn(),
          },
        },
        {
          provide: CampaignService,
          useValue: campaignServiceMock,
        },
        {
          provide: AuthService,
          useValue: authMock,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: routeParams.asObservable(),
            get snapshot() {
              return {
                paramMap: routeParams.value,
              };
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CampaignDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture?.destroy();
    vi.restoreAllMocks();
  });

  it('should create the campaign details component', () => {
    expect(component).toBeTruthy();
  });

  it('should load campaign details successfully', () => {
    expect(campaignServiceMock.getDetails).toHaveBeenCalledWith(1);
    expect(component.state()).toBe('ready');
    expect(component.campaign()?.title).toBe('Test Campaign');
  });

  it('should show loading while fetching campaign details', () => {
    const pendingRequest = new Subject<CampaignDetailsResponse>();

    campaignServiceMock.getDetails.mockReturnValue(pendingRequest.asObservable());

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.state()).toBe('loading');
    expect(component.campaign()).toBeNull();
  });

  it('should show not-found for an invalid campaign id', () => {
    routeParams.next(convertToParamMap({ id: 'invalid' }));

    expect(component.state()).toBe('not-found');
    expect(campaignServiceMock.getDetails).toHaveBeenCalledTimes(1);
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
  ] as const)('should handle HTTP %i errors', (status, expectedState) => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status })),
    );

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.state()).toBe(expectedState);
    expect(component.campaign()).toBeNull();
  });

  it('should show a useful message for unauthorized access', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 401 })),
    );

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.state()).toBe('unauthorized');
    expect(component.errorDetail()).toContain('Please sign in');
  });

  it('should show a useful message for forbidden access', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 403 })),
    );

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.state()).toBe('forbidden');
    expect(component.errorDetail()).toContain('permission');
  });

  it('should handle unexpected server errors', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { detail: 'Server failure' },
          }),
      ),
    );

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.state()).toBe('error');
    expect(component.errorDetail()).toBe('Server failure');
  });

  it('should cancel the previous request when the route changes', () => {
    const firstRequest = new Subject<CampaignDetailsResponse>();

    campaignServiceMock.getDetails.mockImplementation((id: number) =>
      id === 2
        ? firstRequest.asObservable()
        : of(createCampaign({ id: 3, title: 'Third Campaign' })),
    );

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(firstRequest.observed).toBe(true);
    expect(component.state()).toBe('loading');

    routeParams.next(convertToParamMap({ id: '3' }));

    expect(firstRequest.observed).toBe(false);
    expect(component.state()).toBe('ready');
    expect(component.campaign()?.id).toBe(3);
    expect(component.campaign()?.title).toBe('Third Campaign');
  });

  it('should cancel the previous request and reload when retry is called', () => {
    const firstRequest = new Subject<CampaignDetailsResponse>();

    campaignServiceMock.getDetails
      .mockReturnValueOnce(firstRequest.asObservable())
      .mockReturnValueOnce(of(createCampaign({ id: 2, title: 'Reloaded Campaign' })));

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(firstRequest.observed).toBe(true);

    component.retry();

    expect(firstRequest.observed).toBe(false);
    expect(campaignServiceMock.getDetails).toHaveBeenLastCalledWith(2);
    expect(component.state()).toBe('ready');
    expect(component.campaign()?.title).toBe('Reloaded Campaign');
  });

  it('should load the rejection reason for the campaign owner', () => {
    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign({ status: 'Rejected' })));

    campaignServiceMock.getById.mockReturnValue(
      of(createDecisionResponse('Incomplete campaign information')),
    );

    authMock.session.mockReturnValue({ id: 7 });
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('CampaignOwner');

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(campaignServiceMock.getById).toHaveBeenCalledWith(1);
    expect(component.decisionReason()).toBe('Incomplete campaign information');
  });

  it('should not request a rejection reason for a different user', () => {
    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign({ status: 'Rejected' })));

    authMock.session.mockReturnValue({ id: 99 });
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('Backer');

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(campaignServiceMock.getById).not.toHaveBeenCalled();
    expect(component.decisionReason()).toBeNull();
  });

  it('should allow an Admin to load the rejection reason', () => {
    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign({ status: 'Rejected' })));

    campaignServiceMock.getById.mockReturnValue(of(createDecisionResponse('Policy violation')));

    authMock.session.mockReturnValue({ id: 99 });
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('Admin');

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(campaignServiceMock.getById).toHaveBeenCalledWith(1);
    expect(component.decisionReason()).toBe('Policy violation');
  });

  it('should not fail when loading the decision reason fails', () => {
    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign({ status: 'Rejected' })));

    campaignServiceMock.getById.mockReturnValue(
      throwError(() => new Error('Decision reason unavailable')),
    );

    authMock.session.mockReturnValue({ id: 7 });
    authMock.isLoggedIn.mockReturnValue(true);
    authMock.role.mockReturnValue('CampaignOwner');

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.state()).toBe('ready');
    expect(component.decisionReason()).toBeNull();
  });

  it('should label unlimited reward tiers correctly', () => {
    expect(component.placesLeftLabel(createTier({ limit: null, placesLeft: null }))).toBe(
      'Unlimited',
    );
  });

  it('should label full reward tiers correctly', () => {
    expect(component.placesLeftLabel(createTier({ limit: 10, placesLeft: 0 }))).toBe('Full');
  });

  it('should label one remaining reward place correctly', () => {
    expect(component.placesLeftLabel(createTier({ limit: 10, placesLeft: 1 }))).toBe(
      '1 place left',
    );
  });

  it('should label multiple remaining reward places correctly', () => {
    expect(component.placesLeftLabel(createTier({ limit: 10, placesLeft: 4 }))).toBe(
      '4 places left',
    );
  });

  it('should identify full reward tiers', () => {
    expect(component.isTierFull(createTier({ limit: 10, placesLeft: 0 }))).toBe(true);

    expect(component.isTierFull(createTier({ limit: 10, placesLeft: 3 }))).toBe(false);
  });

  it('should identify unlimited reward tiers as not full', () => {
    expect(component.isTierFull(createTier({ limit: null, placesLeft: null }))).toBe(false);
  });

  it('should calculate the remaining time label', () => {
    expect(component.daysLeftLabel()).toBe('5 days left');
  });

  it('should show Ending today when no days remain', () => {
    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign({ daysLeft: 0 })));

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.daysLeftLabel()).toBe('Ending today');
  });

  it('should show Not started for draft campaigns', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(createCampaign({ status: 'Draft', daysLeft: 10 })),
    );

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.daysLeftLabel()).toBe('Not started');
  });

  it('should show Ended for completed campaigns', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(createCampaign({ status: 'Successful', daysLeft: 0 })),
    );

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.daysLeftLabel()).toBe('Ended');
  });

  it('should show the status banner for non-live campaigns', () => {
    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign({ status: 'Cancelled' })));

    routeParams.next(convertToParamMap({ id: '2' }));

    expect(component.showStatusBanner()).toBe(true);
    expect(component.statusBannerMessage()).toContain('cancelled');
  });

  it('should not show the status banner for live campaigns', () => {
    expect(component.showStatusBanner()).toBe(false);
  });

  it('should mark a failed cover image', () => {
    component.onCoverImageError();

    expect(component.coverImageFailed()).toBe(true);
  });
  it('should preserve campaign details while refreshing', () => {
    const pendingRequest = new Subject<CampaignDetailsResponse>();
    const previousCampaign = component.campaign();

    campaignServiceMock.getDetails.mockReturnValue(pendingRequest.asObservable());
    component.retry();

    expect(component.state()).toBe('ready');
    expect(component.campaign()).toBe(previousCampaign);
    expect(component.refreshing()).toBe(true);

    pendingRequest.next(createCampaign({ raisedAmount: 750 }));

    expect(component.campaign()?.raisedAmount).toBe(750);
    expect(component.state()).toBe('ready');
    expect(component.refreshing()).toBe(false);
  });

  it('should cancel a pending refresh when navigating away', () => {
    const pendingRequest = new Subject<CampaignDetailsResponse>();

    campaignServiceMock.getDetails.mockReturnValue(pendingRequest.asObservable());
    component.retry();

    expect(pendingRequest.observed).toBe(true);

    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign({ id: 2 })));
    routeParams.next(convertToParamMap({ id: '2' }));

    expect(pendingRequest.observed).toBe(false);
    expect(component.campaign()?.id).toBe(2);
    expect(component.refreshing()).toBe(false);
    expect(component.refreshError()).toBe('');
  });

  it.each([0, 500])(
    'should preserve campaign details when refresh fails with status %i',
    (status) => {
      const previousCampaign = component.campaign();

      campaignServiceMock.getDetails.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status })),
      );

      component.retry();

      expect(component.state()).toBe('ready');
      expect(component.campaign()).toBe(previousCampaign);
      expect(component.refreshing()).toBe(false);
      expect(component.refreshError()).toContain('Unable to refresh campaign availability');
    },
  );

  it('should recover after retrying a failed refresh', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    component.retry();
    expect(component.refreshError()).not.toBe('');

    campaignServiceMock.getDetails.mockReturnValue(of(createCampaign({ raisedAmount: 800 })));

    component.retry();

    expect(component.state()).toBe('ready');
    expect(component.campaign()?.raisedAmount).toBe(800);
    expect(component.refreshing()).toBe(false);
    expect(component.refreshError()).toBe('');
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
  ] as const)(
    'should clear inaccessible campaign details after refresh returns %i',
    (status, expectedState) => {
      campaignServiceMock.getDetails.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status })),
      );

      component.retry();

      expect(component.state()).toBe(expectedState);
      expect(component.campaign()).toBeNull();
      expect(component.refreshing()).toBe(false);
    },
  );
});
