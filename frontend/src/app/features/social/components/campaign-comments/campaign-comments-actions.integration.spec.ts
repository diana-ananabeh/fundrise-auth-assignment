
import { provideHttpClient } from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import { By } from '@angular/platform-browser';

import { provideRouter } from '@angular/router';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { environment } from '../../../../../environments/environment';

import type {
  CampaignStatus,
} from '../../../../core/models/campaign-status';

import type {
  Role,
} from '../../../../core/models/role';

import { ToastService } from '../../../../core/toast/toast.service';

import type {
  CommentResponse,
} from '../../models/comment.model';

import { CampaignCommentsComponent } from './campaign-comments.component';

import { CommentActionsComponent } from './comment-actions/comment-actions.component';

describe('CampaignCommentsComponent — BONUS-13 integration', () => {
  let fixture:
    ComponentFixture<CampaignCommentsComponent>;

  let component: CampaignCommentsComponent;

  let httpMock: HttpTestingController;

  const campaignId = 7;

  const campaignOwnerId = 20;

  const reply: CommentResponse = {
    id: 2,
    campaignId,
    userId: campaignOwnerId,
    userName: 'Campaign Owner',
    userPhotoUrl: null,
    parentId: 1,
    text: 'Rewards will ship next month.',
    createdAt: '2026-12-19T11:00:00Z',
    replies: [],
  };

  const firstComment: CommentResponse = {
    id: 1,
    campaignId,
    userId: 10,
    userName: 'Demo Backer',
    userPhotoUrl: null,
    parentId: null,
    text: 'When will rewards ship?',
    createdAt: '2026-12-19T10:00:00Z',
    replies: [reply],
  };

  const secondComment: CommentResponse = {
    id: 3,
    campaignId,
    userId: 11,
    userName: 'Another Backer',
    userPhotoUrl: null,
    parentId: null,
    text: 'Is international shipping available?',
    createdAt: '2026-12-18T10:00:00Z',
    replies: [],
  };

  const toastMock = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
  };

  function expectCommentsRequest(page = 1) {
    return httpMock.expectOne({
      method: 'GET',
      url:
        `${environment.apiUrl}` +
        `/campaigns/${campaignId}/comments` +
        `?page=${page}&pageSize=10`,
    });
  }

  function flushComments(
    items: CommentResponse[] = [firstComment],
    totalCount = items.length,
    page = 1
  ): void {
    expectCommentsRequest(page).flush({
      items,
      totalCount,
      page,
      pageSize: 10,
      totalPages: Math.ceil(totalCount / 10),
    });

    fixture.detectChanges();
  }

  function render(
    userId: number | null,
    role: Role | null,
    status: CampaignStatus = 'Live',
    totalCount = 1
  ): void {
    fixture.componentRef.setInput(
      'currentUserId',
      userId
    );

    fixture.componentRef.setInput(
      'currentUserRole',
      role
    );

    fixture.componentRef.setInput(
      'campaignStatus',
      status
    );

    fixture.detectChanges();

    flushComments(
      [firstComment],
      totalCount
    );
  }

  function getActions(): CommentActionsComponent[] {
    return fixture.debugElement
      .queryAll(
        By.directive(CommentActionsComponent)
      )
      .map(
        (element) =>
          element.componentInstance as CommentActionsComponent
      );
  }

  beforeEach(async () => {
    vi.clearAllMocks();

    // Dialog compatibility for the test environment.

    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
    }

    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    }

    await TestBed.configureTestingModule({
      imports: [
        CampaignCommentsComponent,
      ],

      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),

        {
          provide: ToastService,
          useValue: toastMock,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(
      CampaignCommentsComponent
    );

    component = fixture.componentInstance;

    httpMock = TestBed.inject(
      HttpTestingController
    );

    fixture.componentRef.setInput(
      'campaignId',
      campaignId
    );

    fixture.componentRef.setInput(
      'campaignOwnerId',
      campaignOwnerId
    );
  });

  afterEach(() => {
    httpMock.verify();
  });

  // Test 1: Visitor permissions.

  it('should display comments without reply or hide actions for visitors', () => {
    render(null, null);

    expect(component.comments())
      .toEqual([firstComment]);

    expect(getActions().length).toBe(0);

    expect(fixture.nativeElement.textContent)
      .toContain(firstComment.text);

    httpMock.expectNone(
      (request) =>
        request.method === 'POST' ||
        request.method === 'PATCH'
    );
  });

  // Test 2: Backer permissions.

  it('should not display owner actions for a Backer', () => {
    render(10, 'Backer');

    expect(component.canManageComments())
      .toBe(false);

    expect(getActions().length).toBe(0);
  });

  // Test 3: Other campaign owner permissions.

  it('should not display actions for another campaign owner', () => {
    render(99, 'CampaignOwner');

    expect(component.canManageComments())
      .toBe(false);

    expect(getActions().length).toBe(0);
  });

  // Test 4: Actual campaign owner permissions.

  it('should display reply and hide actions for the actual campaign owner', () => {
    render(
      campaignOwnerId,
      'CampaignOwner'
    );

    const actions = getActions();

    expect(actions.length).toBe(2);

    const topLevelActions = actions.find(
      (action) => action.comment().id === firstComment.id
    )!;

    const nestedReplyActions = actions.find(
      (action) => action.comment().id === reply.id
    )!;

    expect(topLevelActions.canReply())
      .toBe(true);

    expect(topLevelActions.canHide())
      .toBe(true);

    expect(nestedReplyActions.canReply())
      .toBe(false);

    expect(nestedReplyActions.canHide())
      .toBe(true);
  });

  // Test 5: Admin moderation permissions.

  it('should allow Admin moderation without owner reply actions', () => {
    render(1, 'Admin');

    const actions = getActions();

    expect(actions.length).toBe(2);

    for (const action of actions) {
      expect(action.canHide()).toBe(true);

      expect(action.canReply()).toBe(false);
    }
  });

  // Test 6: Public campaign restrictions.

  it('should not display owner reply actions on non-public campaigns', () => {
    render(
      campaignOwnerId,
      'CampaignOwner',
      'Cancelled'
    );

    expect(component.isPublicCampaign())
      .toBe(false);

    expect(component.canManageComments())
      .toBe(false);

    expect(getActions().length).toBe(0);
  });

  // Test 7: Admin moderation on non-public campaigns.

  it('should preserve Admin moderation on accessible non-public campaigns', () => {
    render(
      1,
      'Admin',
      'Cancelled'
    );

    expect(component.canManageComments())
      .toBe(true);

    const actions = getActions();

    expect(actions.length).toBe(2);

    for (const action of actions) {
      expect(action.canHide()).toBe(true);

      expect(action.canReply()).toBe(false);
    }
  });

  // Test 8: Reply integration and refresh.

  it('should refresh the current page after a successful owner reply', () => {
    render(
      campaignOwnerId,
      'CampaignOwner',
      'Live',
      11
    );

    component.onPageChange(2);

    fixture.detectChanges();

    flushComments(
      [secondComment],
      11,
      2
    );

    const action = getActions()[0];

    const newReply: CommentResponse = {
      ...reply,
      id: 4,
      parentId: secondComment.id,
      text: 'Yes, international shipping is available.',
    };

    action.replyText.set(
      newReply.text
    );

    action.submitReply();

    const request = httpMock.expectOne({
      method: 'POST',
      url:
        `${environment.apiUrl}` +
        `/comments/${secondComment.id}/reply`,
    });

    expect(request.request.body)
      .toEqual({
        text: newReply.text,
      });

    request.flush(
      newReply,
      {
        status: 201,
        statusText: 'Created',
      }
    );

    fixture.detectChanges();

    expect(component.page()).toBe(2);

    expect(component.loading()).toBe(true);

    flushComments(
      [
        {
          ...secondComment,
          replies: [newReply],
        },
      ],
      11,
      2
    );

    expect(component.page()).toBe(2);

    expect(component.totalCount()).toBe(11);

    expect(fixture.nativeElement.textContent)
      .toContain(newReply.text);

    expect(toastMock.showSuccess)
      .toHaveBeenCalledWith('Reply posted.');
  });

  // Test 9: Hidden nested reply.

  it('should refresh the page and remove a successfully hidden reply', () => {
    render(1, 'Admin');

    const nestedReplyAction = getActions()
      .find(
        (action) => action.comment().id === reply.id
      )!;

    nestedReplyAction.confirmHide();

    const request = httpMock.expectOne({
      method: 'PATCH',
      url:
        `${environment.apiUrl}` +
        `/comments/${reply.id}/hide`,
    });

    expect(request.request.body)
      .toEqual({});

    request.flush(
      null,
      {
        status: 204,
        statusText: 'No Content',
      }
    );

    fixture.detectChanges();

    flushComments([
      {
        ...firstComment,
        replies: [],
      },
    ]);

    expect(component.totalCount()).toBe(1);

    expect(
      component.comments()[0].replies
    ).toEqual([]);

    expect(fixture.nativeElement.textContent)
      .not.toContain(reply.text);

    expect(fixture.nativeElement.textContent)
      .toContain(firstComment.text);
  });

  // Test 10: Pagination recovery after moderation.

  it('should return to the previous page when hiding the last comment on a page', () => {
    render(
      1,
      'Admin',
      'Live',
      11
    );

    component.onPageChange(2);

    fixture.detectChanges();

    flushComments(
      [secondComment],
      11,
      2
    );

    const action = getActions()[0];

    action.confirmHide();

    httpMock.expectOne({
      method: 'PATCH',
      url:
        `${environment.apiUrl}` +
        `/comments/${secondComment.id}/hide`,
    }).flush(
      null,
      {
        status: 204,
        statusText: 'No Content',
      }
    );

    fixture.detectChanges();

    // The previous second page no longer exists.

    flushComments(
      [],
      10,
      2
    );

    expect(component.page()).toBe(1);

    flushComments(
      [firstComment],
      10,
      1
    );

    expect(component.totalCount()).toBe(10);

    expect(component.totalPages()).toBe(1);

    expect(component.page()).toBe(1);

    expect(component.comments())
      .toEqual([firstComment]);

    expect(fixture.nativeElement.textContent)
      .not.toContain(secondComment.text);
  });
});
