
import { provideHttpClient } from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import { provideRouter } from '@angular/router';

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

  function submitQuestion(
    text: string
  ): HTMLTextAreaElement {
    const element: HTMLElement =
      fixture.nativeElement;

    const textarea =
      element.querySelector<HTMLTextAreaElement>(
        '[data-testid="question-text"]'
      )!;

    const form =
      element.querySelector<HTMLFormElement>(
        '[data-testid="question-form"]'
      )!;

    textarea.value = text;

    textarea.dispatchEvent(
      new Event('input', {
        bubbles: true,
      })
    );

    fixture.detectChanges();

    form.dispatchEvent(
      new Event('submit', {
        bubbles: true,
        cancelable: true,
      })
    );

    fixture.detectChanges();

    return textarea;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CampaignCommentsComponent,
      ],

      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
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

    fixture.componentRef.setInput(
      'campaignStatus',
      'Live'
    );

    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  // Test 1: Loading state.

  it('should display a loading state while retrieving comments', () => {
    expect(component.loading()).toBe(true);

    expect(fixture.nativeElement.textContent)
      .toContain('Loading comments');

    flushComments();

    expect(component.loading()).toBe(false);
  });

  // Test 2: Author names and creation dates.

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

  // Test 3: Nested owner replies.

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

  // Test 4: Top-level pagination.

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

  // Test 5: Invalid page navigation.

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

  // Test 6: Empty state.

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

  // Test 7: Error and retry.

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

  // Test 8: Cancel outdated campaign requests.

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

  // Test 9: Public refresh integration method.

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

  // Test 10: Safe text rendering.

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

  // Test 11: Component destruction.

  it('should cancel pending requests when the component is destroyed', () => {
    const request =
      expectCommentsRequest();

    fixture.destroy();

    expect(request.cancelled).toBe(true);
  });

  // Test 12: Visitor access.

  it('should allow visitors to read questions and show the login prompt', () => {
    flushComments();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelector(
        '[data-testid="comment-login-prompt"]'
      )
    ).not.toBeNull();

    expect(
      element.querySelector(
        '[data-testid="question-form"]'
      )
    ).toBeNull();

    expect(element.textContent)
      .toContain(firstComment.text);

    httpMock.expectNone(
      (request) => request.method === 'POST'
    );
  });

  // Test 13: Successful question submission.

  it('should return to page one and display the newly posted question', () => {
    fixture.componentRef.setInput(
      'currentUserId',
      10
    );

    fixture.detectChanges();

    flushComments(
      [firstComment],
      11
    );

    component.onPageChange(2);

    fixture.detectChanges();

    flushComments(
      [secondComment],
      11,
      2
    );

    const text =
      'Is international shipping available?';

    const createdComment: CommentResponse = {
      ...firstComment,
      id: 99,
      text,
      createdAt: '2026-12-20T00:00:00Z',
      replies: [],
    };

    submitQuestion('  ' + text + '  ');

    const request = httpMock.expectOne({
      method: 'POST',
      url: `${environment.apiUrl}/campaigns/${campaignId}/comments`,
    });

    expect(request.request.body)
      .toEqual({ text });

    request.flush(
      createdComment,
      {
        status: 201,
        statusText: 'Created',
      }
    );

    fixture.detectChanges();

    expect(component.page()).toBe(1);

    expect(component.loading()).toBe(true);

    flushComments(
      [createdComment, firstComment],
      12,
      1
    );

    expect(component.totalCount()).toBe(12);

    expect(component.comments()[0])
      .toEqual(createdComment);

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelector(
        '[data-testid="comment-text"]'
      )?.textContent
    ).toContain(text);

    expect(element.textContent)
      .toContain(
        'Your question was posted successfully.'
      );

    expect(
      element.querySelector<HTMLTextAreaElement>(
        '[data-testid="question-text"]'
      )?.value
    ).toBe('');
  });

  // Test 14: Failed submission preserves form state.

  it('should preserve the question and current page when posting fails', () => {
    fixture.componentRef.setInput(
      'currentUserId',
      10
    );

    fixture.detectChanges();

    flushComments(
      [firstComment],
      11
    );

    component.onPageChange(2);

    fixture.detectChanges();

    flushComments(
      [secondComment],
      11,
      2
    );

    const text =
      'Can I change my reward tier?';

    const textarea =
      submitQuestion(text);

    httpMock.expectOne({
      method: 'POST',
      url: `${environment.apiUrl}/campaigns/${campaignId}/comments`,
    }).flush(
      {
        detail: 'The question could not be posted.',
      },
      {
        status: 400,
        statusText: 'Bad Request',
      }
    );

    fixture.detectChanges();

    expect(component.page()).toBe(2);

    expect(component.comments())
      .toEqual([secondComment]);

    expect(textarea.value).toBe(text);

    expect(fixture.nativeElement.textContent)
      .toContain(
        'The question could not be posted.'
      );

    httpMock.expectNone(
      (request) => request.method === 'GET'
    );
  });

  // Test 15: Non-public campaign restrictions.

  it('should not display the posting form for a non-public campaign', () => {
    fixture.componentRef.setInput(
      'currentUserId',
      10
    );

    fixture.componentRef.setInput(
      'campaignStatus',
      'Draft'
    );

    fixture.detectChanges();

    flushComments();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelector(
        '[data-testid="question-form"]'
      )
    ).toBeNull();

    expect(element.textContent)
      .toContain(
        'Questions are not available for this campaign.'
      );

    httpMock.expectNone(
      (request) => request.method === 'POST'
    );
  });

  // Test 16: Ignore outdated creation events.

  it('should ignore a created comment from another campaign', () => {
    flushComments();

    component.onCommentCreated({
      ...firstComment,
      campaignId: 99,
    });

    expect(component.comments())
      .toEqual([firstComment]);

    httpMock.expectNone(() => true);
  });
});
