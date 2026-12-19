import { provideHttpClient } from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { environment } from '../../../../../environments/environment';

import type {
  CommentResponse,
} from '../../models/comment.model';

import { CampaignCommentsComponent } from './campaign-comments.component';

describe('CampaignCommentsComponent', () => {
  let fixture:
    ComponentFixture<CampaignCommentsComponent>;

  let component: CampaignCommentsComponent;

  let httpMock: HttpTestingController;

  const campaignId = 7;

  const campaignOwnerId = 20;

  const ownerReply: CommentResponse = {
    id: 2,
    campaignId: 7,
    userId: 20,
    userName: 'Campaign Owner',
    userPhotoUrl: null,
    parentId: 1,
    text: 'The project will start next month.',
    createdAt: '2026-12-19T11:00:00Z',
    replies: [],
  };

  const firstComment: CommentResponse = {
    id: 1,
    campaignId: 7,
    userId: 10,
    userName: 'Demo Backer',
    userPhotoUrl: null,
    parentId: null,
    text: 'When will the project start?',
    createdAt: '2026-12-19T10:00:00Z',
    replies: [ownerReply],
  };

  const secondComment: CommentResponse = {
    id: 3,
    campaignId: 7,
    userId: 11,
    userName: 'Another Backer',
    userPhotoUrl: null,
    parentId: null,
    text: 'How can I receive updates?',
    createdAt: '2026-12-18T10:00:00Z',
    replies: [],
  };

  function expectCommentsRequest(
    page = 1,
    id = campaignId
  ) {
    return httpMock.expectOne(
      `${environment.apiUrl}/campaigns/${id}/comments?page=${page}&pageSize=10`
    );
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CampaignCommentsComponent,
      ],

      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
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

    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should display a loading state while retrieving comments', () => {
    expect(component.loading()).toBe(true);

    expect(fixture.nativeElement.textContent)
      .toContain('Loading comments');

    flushComments();

    expect(component.loading()).toBe(false);
  });

  it('should display visible comments with author names and dates', () => {
    flushComments([
      firstComment,
      secondComment,
    ]);

    const element = fixture.nativeElement;

    const comments = element.querySelectorAll(
      '[data-testid="top-level-comment"]'
    );

    expect(comments.length).toBe(2);

    expect(comments[0].textContent)
      .toContain('Demo Backer');

    expect(comments[0].textContent)
      .toContain(firstComment.text);

    expect(
      comments[0]
        .querySelector('time')
        .getAttribute('datetime')
    ).toBe(firstComment.createdAt);

    expect(comments[1].textContent)
      .toContain(secondComment.text);
  });

  it('should display owner replies beneath their original comments', () => {
    flushComments([
      firstComment,
      secondComment,
    ]);

    const comments =
      fixture.nativeElement.querySelectorAll(
        '[data-testid="top-level-comment"]'
      );

    const firstReplies =
      comments[0].querySelectorAll(
        '[data-testid="comment-reply"]'
      );

    const secondReplies =
      comments[1].querySelectorAll(
        '[data-testid="comment-reply"]'
      );

    expect(firstReplies.length).toBe(1);

    expect(secondReplies.length).toBe(0);

    expect(firstReplies[0].textContent)
      .toContain(ownerReply.text);

    expect(
      firstReplies[0]
        .querySelector('.owner-badge')
        .textContent
    ).toContain('Campaign Owner');
  });

  it('should paginate top-level comments without counting nested replies', () => {
    flushComments(
      [firstComment],
      11
    );

    expect(component.totalCount()).toBe(11);

    expect(component.totalPages()).toBe(2);

    expect(component.page()).toBe(1);

    const nextButton: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        'button[aria-label="Go to next page"]'
      );

    nextButton.click();

    fixture.detectChanges();

    flushComments(
      [secondComment],
      11,
      2
    );

    expect(component.page()).toBe(2);

    expect(component.comments())
      .toEqual([secondComment]);

    expect(fixture.nativeElement.textContent)
      .toContain(secondComment.text);

    expect(fixture.nativeElement.textContent)
      .not.toContain(ownerReply.text);
  });

  it('should reject invalid page navigation', () => {
    flushComments(
      [firstComment],
      11
    );

    component.onPageChange(0);

    component.onPageChange(-1);

    component.onPageChange(3);

    component.onPageChange(1);

    component.onPageChange(1.5);

    component.onPageChange(Number.NaN);

    expect(component.page()).toBe(1);

    httpMock.expectNone(() => true);
  });

  it('should display an empty state when no questions exist', () => {
    flushComments([]);

    expect(component.comments()).toEqual([]);

    expect(fixture.nativeElement.textContent)
      .toContain('No questions yet');

    expect(
      fixture.nativeElement.querySelector(
        'app-pagination'
      )
    ).toBeNull();
  });

  it('should display API errors and allow retry', () => {
    expectCommentsRequest().flush(
      {
        detail: 'Unable to retrieve comments.',
      },
      {
        status: 500,
        statusText: 'Internal Server Error',
      }
    );

    fixture.detectChanges();

    expect(component.loading()).toBe(false);

    expect(component.error())
      .toBe('Unable to retrieve comments.');

    expect(fixture.nativeElement.textContent)
      .toContain('Unable to load comments');

    const retryButton: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        'app-state-message button'
      );

    retryButton.click();

    fixture.detectChanges();

    expect(component.loading()).toBe(true);

    flushComments();

    expect(component.error()).toBeNull();

    expect(component.comments())
      .toEqual([firstComment]);
  });

  it('should cancel outdated requests when the campaign changes', () => {
    const previousRequest =
      expectCommentsRequest();

    fixture.componentRef.setInput(
      'campaignId',
      8
    );

    fixture.detectChanges();

    expect(previousRequest.cancelled)
      .toBe(true);

    const newCampaignComment: CommentResponse = {
      ...secondComment,
      campaignId: 8,
      text: 'Question for the new campaign.',
    };

    expectCommentsRequest(1, 8).flush({
      items: [newCampaignComment],
      totalCount: 1,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });

    fixture.detectChanges();

    expect(component.page()).toBe(1);

    expect(component.comments())
      .toEqual([newCampaignComment]);

    expect(fixture.nativeElement.textContent)
      .toContain(newCampaignComment.text);

    expect(fixture.nativeElement.textContent)
      .not.toContain(firstComment.text);
  });

  it('should refresh the current page on demand', () => {
    flushComments();

    component.refreshComments();

    fixture.detectChanges();

    expect(component.loading()).toBe(true);

    flushComments([
      firstComment,
      secondComment,
    ]);

    expect(component.comments().length).toBe(2);

    expect(component.totalCount()).toBe(2);
  });

  it('should render comment and reply text safely without HTML injection', () => {
    const unsafeComment =
      '<img src="x" onerror="alert(1)">';

    const unsafeReply =
      '<script>alert(2)</script>';

    flushComments([
      {
        ...firstComment,
        text: unsafeComment,
        replies: [
          {
            ...ownerReply,
            text: unsafeReply,
          },
        ],
      },
    ]);

    const commentText =
      fixture.nativeElement.querySelector(
        '[data-testid="comment-text"]'
      );

    const replyText =
      fixture.nativeElement.querySelector(
        '[data-testid="reply-text"]'
      );

    expect(commentText.textContent)
      .toContain(unsafeComment);

    expect(replyText.textContent)
      .toContain(unsafeReply);

    expect(
      commentText.querySelector('img')
    ).toBeNull();

    expect(
      replyText.querySelector('script')
    ).toBeNull();
  });

  it('should cancel pending requests when the component is destroyed', () => {
    const request =
      expectCommentsRequest();

    fixture.destroy();

    expect(request.cancelled).toBe(true);
  });
});