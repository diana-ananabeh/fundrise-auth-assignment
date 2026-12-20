
import {
  HttpErrorResponse,
  provideHttpClient,
} from '@angular/common/http';

import {
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import { By } from '@angular/platform-browser';

import {
  ActivatedRoute,
  ParamMap,
  convertToParamMap,
  provideRouter,
} from '@angular/router';

import {
  BehaviorSubject,
  of,
  Subject,
  throwError,
} from 'rxjs';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { AuthService } from '../../../../core/auth/auth.service';

import type {
  CampaignDetailsResponse,
  CampaignResponse,
  CampaignDetailsTierResponse,
} from '../../../../core/models/campaign.models';

import type { Role } from '../../../../core/models/role';

import { PledgesService } from '../../../pledges/services/pledges.service';

import { CampaignCommentsComponent } from '../../../social/components/campaign-comments/campaign-comments.component';

import { CampaignCommentsService } from '../../../social/services/campaign-comments.service';

import { CampaignUpdatesService } from '../../../social/services/campaign-updates.service';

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

  const commentsServiceMock = {
    getComments: vi.fn(),
    createComment: vi.fn(),
  };

  const updatesServiceMock = {
    getUpdates: vi.fn(),
    createUpdate: vi.fn(),
  };

  const authMock = {
    session: vi.fn(
      (): { id: number } | null => null
    ),

    isLoggedIn: vi.fn(() => false),

    role: vi.fn(
      (): Role | null => null
    ),
  };

  function createCampaign(
    overrides: Partial<CampaignDetailsResponse> = {}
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
    overrides: Partial<CampaignDetailsTierResponse> = {}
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

  function createDecisionResponse(
    reason: string | null
  ): CampaignResponse {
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

  function recreatePage(): void {
    fixture.destroy();

    fixture = TestBed.createComponent(
      CampaignDetailsPage
    );

    component = fixture.componentInstance;

    fixture.detectChanges();
  }

  function getCommentsComponent():
    CampaignCommentsComponent | null {
    const element = fixture.debugElement.query(
      By.directive(CampaignCommentsComponent)
    );

    return element
      ? element.componentInstance
      : null;
  }

  beforeEach(async () => {
    vi.resetAllMocks();

    routeParams = new BehaviorSubject(
      convertToParamMap({
        id: '1',
      })
    );

    campaignServiceMock.getDetails.mockReturnValue(
      of(createCampaign())
    );

    campaignServiceMock.getById.mockReturnValue(
      of(createDecisionResponse(null))
    );

    commentsServiceMock.getComments.mockReturnValue(
      of({
        items: [],
        totalCount: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
      })
    );

    updatesServiceMock.getUpdates.mockReturnValue(
      of({
        items: [],
        totalCount: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
      })
    );

    authMock.session.mockReturnValue(null);

    authMock.isLoggedIn.mockReturnValue(false);

    authMock.role.mockReturnValue(null);

    await TestBed.configureTestingModule({
      imports: [
        CampaignDetailsPage,
      ],

      providers: [
        provideRouter([]),

        provideHttpClient(),

        provideHttpClientTesting(),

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
          provide: CampaignCommentsService,
          useValue: commentsServiceMock,
        },

        {
          provide: CampaignUpdatesService,
          useValue: updatesServiceMock,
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

    fixture = TestBed.createComponent(
      CampaignDetailsPage
    );

    component = fixture.componentInstance;

    fixture.detectChanges();
  });

  afterEach(() => {
    fixture?.destroy();

    vi.restoreAllMocks();
  });

  // Existing campaign details tests.

  it('should create the campaign details component', () => {
    expect(component).toBeTruthy();
  });

  it('should load campaign details successfully', () => {
    expect(campaignServiceMock.getDetails)
      .toHaveBeenCalledWith(1);

    expect(component.state())
      .toBe('ready');

    expect(component.campaign()?.title)
      .toBe('Test Campaign');
  });

  it('should show loading while fetching campaign details', () => {
    const pendingRequest =
      new Subject<CampaignDetailsResponse>();

    campaignServiceMock.getDetails.mockReturnValue(
      pendingRequest.asObservable()
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.state())
      .toBe('loading');

    expect(component.campaign())
      .toBeNull();
  });

  it('should show not-found for an invalid campaign id', () => {
    routeParams.next(
      convertToParamMap({
        id: 'invalid',
      })
    );

    expect(component.state())
      .toBe('not-found');

    expect(campaignServiceMock.getDetails)
      .toHaveBeenCalledTimes(1);
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
  ] as const)(
    'should handle HTTP %i errors',
    (status, expectedState) => {
      campaignServiceMock.getDetails.mockReturnValue(
        throwError(
          () => new HttpErrorResponse({ status })
        )
      );

      routeParams.next(
        convertToParamMap({
          id: '2',
        })
      );

      expect(component.state())
        .toBe(expectedState);

      expect(component.campaign())
        .toBeNull();
    }
  );

  it('should show a useful message for unauthorized access', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({
          status: 401,
        })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.state())
      .toBe('unauthorized');

    expect(component.errorDetail())
      .toContain('Please sign in');
  });

  it('should show a useful message for forbidden access', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({
          status: 403,
        })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.state())
      .toBe('forbidden');

    expect(component.errorDetail())
      .toContain('permission');
  });

  it('should handle unexpected server errors', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: {
              detail: 'Server failure',
            },
          })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.state())
      .toBe('error');

    expect(component.errorDetail())
      .toBe('Server failure');
  });

  it('should cancel the previous request when the route changes', () => {
    const firstRequest =
      new Subject<CampaignDetailsResponse>();

    campaignServiceMock.getDetails.mockImplementation(
      (id: number) =>
        id === 2
          ? firstRequest.asObservable()
          : of(
              createCampaign({
                id: 3,
                title: 'Third Campaign',
              })
            )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(firstRequest.observed)
      .toBe(true);

    expect(component.state())
      .toBe('loading');

    routeParams.next(
      convertToParamMap({
        id: '3',
      })
    );

    expect(firstRequest.observed)
      .toBe(false);

    expect(component.state())
      .toBe('ready');

    expect(component.campaign()?.id)
      .toBe(3);

    expect(component.campaign()?.title)
      .toBe('Third Campaign');
  });

  it('should cancel the previous request and reload when retry is called', () => {
    const firstRequest =
      new Subject<CampaignDetailsResponse>();

    campaignServiceMock.getDetails
      .mockReturnValueOnce(
        firstRequest.asObservable()
      )
      .mockReturnValueOnce(
        of(
          createCampaign({
            id: 2,
            title: 'Reloaded Campaign',
          })
        )
      );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(firstRequest.observed)
      .toBe(true);

    component.retry();

    expect(firstRequest.observed)
      .toBe(false);

    expect(campaignServiceMock.getDetails)
      .toHaveBeenLastCalledWith(2);

    expect(component.state())
      .toBe('ready');

    expect(component.campaign()?.title)
      .toBe('Reloaded Campaign');
  });

  it('should load the rejection reason for the campaign owner', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Rejected',
        })
      )
    );

    campaignServiceMock.getById.mockReturnValue(
      of(
        createDecisionResponse(
          'Incomplete campaign information'
        )
      )
    );

    authMock.session.mockReturnValue({
      id: 7,
    });

    authMock.isLoggedIn.mockReturnValue(true);

    authMock.role.mockReturnValue('CampaignOwner');

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(campaignServiceMock.getById)
      .toHaveBeenCalledWith(1);

    expect(component.decisionReason())
      .toBe('Incomplete campaign information');
  });

  it('should not request a rejection reason for a different user', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Rejected',
        })
      )
    );

    authMock.session.mockReturnValue({
      id: 99,
    });

    authMock.isLoggedIn.mockReturnValue(true);

    authMock.role.mockReturnValue('Backer');

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(campaignServiceMock.getById)
      .not.toHaveBeenCalled();

    expect(component.decisionReason())
      .toBeNull();
  });

  it('should allow an Admin to load the rejection reason', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Rejected',
        })
      )
    );

    campaignServiceMock.getById.mockReturnValue(
      of(
        createDecisionResponse(
          'Policy violation'
        )
      )
    );

    authMock.session.mockReturnValue({
      id: 99,
    });

    authMock.isLoggedIn.mockReturnValue(true);

    authMock.role.mockReturnValue('Admin');

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(campaignServiceMock.getById)
      .toHaveBeenCalledWith(1);

    expect(component.decisionReason())
      .toBe('Policy violation');
  });

  it('should not fail when loading the decision reason fails', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Rejected',
        })
      )
    );

    campaignServiceMock.getById.mockReturnValue(
      throwError(
        () =>
          new Error('Decision reason unavailable')
      )
    );

    authMock.session.mockReturnValue({
      id: 7,
    });

    authMock.isLoggedIn.mockReturnValue(true);

    authMock.role.mockReturnValue('CampaignOwner');

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.state())
      .toBe('ready');

    expect(component.decisionReason())
      .toBeNull();
  });

  // Reward tier tests.

  it('should label unlimited reward tiers correctly', () => {
    expect(
      component.placesLeftLabel(
        createTier({
          limit: null,
          placesLeft: null,
        })
      )
    ).toBe('Unlimited');
  });

  it('should label full reward tiers correctly', () => {
    expect(
      component.placesLeftLabel(
        createTier({
          limit: 10,
          placesLeft: 0,
        })
      )
    ).toBe('Full');
  });

  it('should label one remaining reward place correctly', () => {
    expect(
      component.placesLeftLabel(
        createTier({
          limit: 10,
          placesLeft: 1,
        })
      )
    ).toBe('1 place left');
  });

  it('should label multiple remaining reward places correctly', () => {
    expect(
      component.placesLeftLabel(
        createTier({
          limit: 10,
          placesLeft: 4,
        })
      )
    ).toBe('4 places left');
  });

  it('should identify full reward tiers', () => {
    expect(
      component.isTierFull(
        createTier({
          limit: 10,
          placesLeft: 0,
        })
      )
    ).toBe(true);

    expect(
      component.isTierFull(
        createTier({
          limit: 10,
          placesLeft: 3,
        })
      )
    ).toBe(false);
  });

  it('should identify unlimited reward tiers as not full', () => {
    expect(
      component.isTierFull(
        createTier({
          limit: null,
          placesLeft: null,
        })
      )
    ).toBe(false);
  });

  // Campaign status and time tests.

  it('should calculate the remaining time label', () => {
    expect(component.daysLeftLabel())
      .toBe('5 days left');
  });

  it('should show Ending today when no days remain', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          daysLeft: 0,
        })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.daysLeftLabel())
      .toBe('Ending today');
  });

  it('should show Not started for draft campaigns', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Draft',
          daysLeft: 10,
        })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.daysLeftLabel())
      .toBe('Not started');
  });

  it('should show Ended for completed campaigns', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Successful',
          daysLeft: 0,
        })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.daysLeftLabel())
      .toBe('Ended');
  });

  it('should show the status banner for non-live campaigns', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Cancelled',
        })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(component.showStatusBanner())
      .toBe(true);

    expect(component.statusBannerMessage())
      .toContain('cancelled');
  });

  it('should not show the status banner for live campaigns', () => {
    expect(component.showStatusBanner())
      .toBe(false);
  });

  it('should mark a failed cover image', () => {
    component.onCoverImageError();

    expect(component.coverImageFailed())
      .toBe(true);
  });

  // Campaign refresh tests.

  it('should preserve campaign details while refreshing', () => {
    const pendingRequest =
      new Subject<CampaignDetailsResponse>();

    const previousCampaign =
      component.campaign();

    campaignServiceMock.getDetails.mockReturnValue(
      pendingRequest.asObservable()
    );

    component.retry();

    expect(component.state())
      .toBe('ready');

    expect(component.campaign())
      .toBe(previousCampaign);

    expect(component.refreshing())
      .toBe(true);

    pendingRequest.next(
      createCampaign({
        raisedAmount: 750,
      })
    );

    expect(component.campaign()?.raisedAmount)
      .toBe(750);

    expect(component.state())
      .toBe('ready');

    expect(component.refreshing())
      .toBe(false);
  });

  it('should cancel a pending refresh when navigating away', () => {
    const pendingRequest =
      new Subject<CampaignDetailsResponse>();

    campaignServiceMock.getDetails.mockReturnValue(
      pendingRequest.asObservable()
    );

    component.retry();

    expect(pendingRequest.observed)
      .toBe(true);

    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          id: 2,
        })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    expect(pendingRequest.observed)
      .toBe(false);

    expect(component.campaign()?.id)
      .toBe(2);

    expect(component.refreshing())
      .toBe(false);

    expect(component.refreshError())
      .toBe('');
  });

  it.each([0, 500])(
    'should preserve campaign details when refresh fails with status %i',
    (status) => {
      const previousCampaign =
        component.campaign();

      campaignServiceMock.getDetails.mockReturnValue(
        throwError(
          () => new HttpErrorResponse({ status })
        )
      );

      component.retry();

      expect(component.state())
        .toBe('ready');

      expect(component.campaign())
        .toBe(previousCampaign);

      expect(component.refreshing())
        .toBe(false);

      expect(component.refreshError())
        .toContain(
          'Unable to refresh campaign availability'
        );
    }
  );

  it('should recover after retrying a failed refresh', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({
          status: 500,
        })
      )
    );

    component.retry();

    expect(component.refreshError())
      .not.toBe('');

    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          raisedAmount: 800,
        })
      )
    );

    component.retry();

    expect(component.state())
      .toBe('ready');

    expect(component.campaign()?.raisedAmount)
      .toBe(800);

    expect(component.refreshError())
      .toBe('');
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
  ] as const)(
    'should clear inaccessible campaign details after refresh returns %i',
    (status, expectedState) => {
      campaignServiceMock.getDetails.mockReturnValue(
        throwError(
          () => new HttpErrorResponse({ status })
        )
      );

      component.retry();

      expect(component.state())
        .toBe(expectedState);

      expect(component.campaign())
        .toBeNull();

      expect(component.refreshing())
        .toBe(false);
    }
  );

  // BONUS-12 / BONUS-13 integration tests.

  // Integration test 1: Public visitor.

  it('should display campaign comments for public visitors', () => {
    const commentsComponent =
      getCommentsComponent();

    expect(commentsComponent)
      .not.toBeNull();

    expect(commentsComponent?.campaignId())
      .toBe(1);

    expect(commentsComponent?.campaignOwnerId())
      .toBe(7);

    expect(commentsComponent?.campaignStatus())
      .toBe('Live');

    expect(commentsComponent?.currentUserId())
      .toBeNull();

    expect(commentsComponent?.currentUserRole())
      .toBeNull();

    expect(commentsServiceMock.getComments)
      .toHaveBeenCalledWith(1, 1, 10);

    expect(fixture.nativeElement.textContent)
      .toContain('Questions & Answers');

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="comment-login-prompt"]'
      )
    ).not.toBeNull();
  });

  // Integration test 2: Authenticated Backer.

  it('should pass the authenticated Backer identity to campaign comments', () => {
    authMock.session.mockReturnValue({
      id: 10,
    });

    authMock.isLoggedIn.mockReturnValue(true);

    authMock.role.mockReturnValue('Backer');

    recreatePage();

    const commentsComponent =
      getCommentsComponent();

    expect(commentsComponent)
      .not.toBeNull();

    expect(commentsComponent?.currentUserId())
      .toBe(10);

    expect(commentsComponent?.currentUserRole())
      .toBe('Backer');

    expect(commentsComponent?.canManageComments())
      .toBe(false);

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="question-form"]'
      )
    ).not.toBeNull();
  });

  // Integration test 3: Expired session.

  it('should treat an expired session as a visitor for campaign comments', () => {
    authMock.session.mockReturnValue({
      id: 7,
    });

    authMock.isLoggedIn.mockReturnValue(false);

    authMock.role.mockReturnValue(null);

    recreatePage();

    const commentsComponent =
      getCommentsComponent();

    expect(commentsComponent)
      .not.toBeNull();

    expect(commentsComponent?.currentUserId())
      .toBeNull();

    expect(commentsComponent?.currentUserRole())
      .toBeNull();

    expect(commentsComponent?.canManageComments())
      .toBe(false);

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="question-form"]'
      )
    ).toBeNull();
  });

  // Integration test 4: Campaign owner.

  it('should pass the actual campaign owner identity to campaign comments', () => {
    authMock.session.mockReturnValue({
      id: 7,
    });

    authMock.isLoggedIn.mockReturnValue(true);

    authMock.role.mockReturnValue('CampaignOwner');

    recreatePage();

    const commentsComponent =
      getCommentsComponent();

    expect(commentsComponent)
      .not.toBeNull();

    expect(commentsComponent?.currentUserId())
      .toBe(7);

    expect(commentsComponent?.currentUserRole())
      .toBe('CampaignOwner');

    expect(commentsComponent?.canManageComments())
      .toBe(true);
  });

  // Integration test 5: Admin access.

  it('should allow an Admin to view comments on an accessible non-public campaign', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Draft',
        })
      )
    );

    authMock.session.mockReturnValue({
      id: 99,
    });

    authMock.isLoggedIn.mockReturnValue(true);

    authMock.role.mockReturnValue('Admin');

    recreatePage();

    const commentsComponent =
      getCommentsComponent();

    expect(commentsComponent)
      .not.toBeNull();

    expect(commentsComponent?.campaignStatus())
      .toBe('Draft');

    expect(commentsComponent?.currentUserRole())
      .toBe('Admin');

    expect(commentsComponent?.canManageComments())
      .toBe(true);

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="question-form"]'
      )
    ).toBeNull();
  });

  // Integration test 6: Non-public visitor restriction.

  it('should not load comments for an inaccessible non-public campaign', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          status: 'Draft',
        })
      )
    );

    authMock.session.mockReturnValue(null);

    authMock.isLoggedIn.mockReturnValue(false);

    authMock.role.mockReturnValue(null);

    commentsServiceMock.getComments.mockClear();

    recreatePage();

    expect(getCommentsComponent())
      .toBeNull();

    expect(commentsServiceMock.getComments)
      .not.toHaveBeenCalled();
  });

  // Integration test 7: Campaign navigation.

  it('should pass the new campaign identity to comments when the route changes', () => {
    campaignServiceMock.getDetails.mockReturnValue(
      of(
        createCampaign({
          id: 2,
          ownerId: 15,
          title: 'Second Campaign',
        })
      )
    );

    routeParams.next(
      convertToParamMap({
        id: '2',
      })
    );

    fixture.detectChanges();

    const commentsComponent =
      getCommentsComponent();

    expect(commentsComponent)
      .not.toBeNull();

    expect(commentsComponent?.campaignId())
      .toBe(2);

    expect(commentsComponent?.campaignOwnerId())
      .toBe(15);

    expect(commentsServiceMock.getComments)
      .toHaveBeenLastCalledWith(2, 1, 10);
  });

  // Integration test 8: Independent comments error handling.

  it('should preserve campaign details when loading comments fails', () => {
    commentsServiceMock.getComments.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: {
              detail: 'Unable to load comments.',
            },
          })
      )
    );

    recreatePage();

    expect(component.state())
      .toBe('ready');

    expect(component.campaign()?.title)
      .toBe('Test Campaign');

    expect(getCommentsComponent()?.error())
      .toBe('Unable to load comments.');

    expect(fixture.nativeElement.textContent)
      .toContain('Test Campaign');

    expect(fixture.nativeElement.textContent)
      .toContain('Unable to load comments');
  });
});
