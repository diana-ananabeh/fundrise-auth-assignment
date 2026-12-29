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
  vi,
} from 'vitest';

import { environment } from '../../../../../environments/environment';

import type {
  CommentResponse,
} from '../../models/comment.model';

import { PostCommentFormComponent } from './post-comment-form.component';

describe('PostCommentFormComponent', () => {
  let fixture:
    ComponentFixture<PostCommentFormComponent>;

  let component: PostCommentFormComponent;

  let httpMock: HttpTestingController;

  const campaignId = 7;

  const commentsUrl =
    `${environment.apiUrl}/campaigns/7/comments`;

  const createdComment: CommentResponse = {
    id: 1,
    campaignId: 7,
    userId: 10,
    userName: 'Demo Backer',
    userPhotoUrl: null,
    parentId: null,
    text: 'When will the project start?',
    createdAt: '2026-12-19T12:00:00Z',
    replies: [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PostCommentFormComponent,
      ],

      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(
      PostCommentFormComponent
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
      'campaignStatus',
      'Live'
    );

    fixture.componentRef.setInput(
      'currentUserId',
      10
    );

    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should display a login prompt and prevent visitors from posting', () => {
    fixture.componentRef.setInput(
      'currentUserId',
      null
    );

    fixture.detectChanges();

    expect(component.canPost()).toBe(false);

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="question-form"]'
      )
    ).toBeNull();

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="comment-login-prompt"]'
      )
    ).not.toBeNull();

    const loginLink =
      fixture.nativeElement.querySelector('a');

    expect(
      loginLink.getAttribute('href')
    ).toContain('/login?returnUrl=');

    component.questionText.set('A question');

    component.submitQuestion();

    httpMock.expectNone(commentsUrl);
  });

  it('should prevent posting questions on non-public campaigns', () => {
    fixture.componentRef.setInput(
      'campaignStatus',
      'Draft'
    );

    fixture.detectChanges();

    expect(component.canPost()).toBe(false);

    expect(fixture.nativeElement.textContent)
      .toContain(
        'Questions are not available for this campaign.'
      );

    component.questionText.set('A question');

    component.submitQuestion();

    httpMock.expectNone(commentsUrl);
  });

  it('should submit a valid question and emit the created comment', () => {
    const emitted = vi.fn();

    component.commentCreated.subscribe(emitted);

    component.questionText.set(
      '  When will the project start?  '
    );

    component.submitQuestion();

    const request =
      httpMock.expectOne(commentsUrl);

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual({
      text: 'When will the project start?',
    });

    expect(component.isSubmitting()).toBe(true);

    request.flush(createdComment, {
      status: 201,
      statusText: 'Created',
    });

    fixture.detectChanges();

    expect(component.isSubmitting()).toBe(false);

    expect(component.questionText()).toBe('');

    expect(component.characterCount()).toBe(0);

    expect(component.success())
      .toBe('Your question was posted successfully.');

    expect(emitted)
      .toHaveBeenCalledWith(createdComment);
  });

  it('should reject empty and whitespace-only questions', () => {
    component.questionText.set('');

    component.submitQuestion();

    expect(component.validationError())
      .toBe('Comment text is required.');

    component.questionText.set('   ');

    component.submitQuestion();

    fixture.detectChanges();

    expect(component.validationError())
      .toBe('Comment text is required.');

    expect(fixture.nativeElement.textContent)
      .toContain('Comment text is required.');

    httpMock.expectNone(commentsUrl);
  });

  it('should reject questions longer than 1000 characters', () => {
    component.questionText.set(
      'a'.repeat(1001)
    );

    component.submitQuestion();

    fixture.detectChanges();

    expect(component.characterCount())
      .toBe(1001);

    expect(component.validationError())
      .toBe(
        'Comment text must not exceed 1000 characters.'
      );

    expect(fixture.nativeElement.textContent)
      .toContain('1001/1000');

    httpMock.expectNone(commentsUrl);
  });

  it('should accept questions containing exactly 1000 characters', () => {
    const text = 'a'.repeat(1000);

    component.questionText.set(text);

    expect(component.characterCount())
      .toBe(1000);

    expect(component.validationError())
      .toBeNull();

    component.submitQuestion();

    const request =
      httpMock.expectOne(commentsUrl);

    expect(request.request.body)
      .toEqual({ text });

    request.flush(
      {
        ...createdComment,
        text,
      },
      {
        status: 201,
        statusText: 'Created',
      }
    );

    expect(component.questionText()).toBe('');
  });

  it('should prevent duplicate submissions while a request is pending', () => {
    component.questionText.set(
      createdComment.text
    );

    component.submitQuestion();

    component.submitQuestion();

    fixture.detectChanges();

    const request =
      httpMock.expectOne(commentsUrl);

    const submitButton: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '[data-testid="post-question-button"]'
      );

    expect(submitButton.disabled).toBe(true);

    request.flush(createdComment, {
      status: 201,
      statusText: 'Created',
    });

    expect(component.isSubmitting())
      .toBe(false);
  });

  it('should display backend validation errors and preserve the question text', () => {
    const text = createdComment.text;

    component.questionText.set(text);

    component.submitQuestion();

    httpMock.expectOne(commentsUrl).flush(
      {
        errors: {
          Text: [
            'The submitted comment is invalid.',
          ],
        },
      },
      {
        status: 400,
        statusText: 'Bad Request',
      }
    );

    fixture.detectChanges();

    expect(component.isSubmitting())
      .toBe(false);

    expect(component.questionText())
      .toBe(text);

    expect(component.error())
      .toBe('The submitted comment is invalid.');

    expect(fixture.nativeElement.textContent)
      .toContain('The submitted comment is invalid.');
  });

  it('should display an authentication error when the session expires', () => {
    component.questionText.set(
      createdComment.text
    );

    component.submitQuestion();

    httpMock.expectOne(commentsUrl).flush(
      {},
      {
        status: 401,
        statusText: 'Unauthorized',
      }
    );

    expect(component.error())
      .toBe(
        'Your session has expired. Please log in again.'
      );

    expect(component.isSubmitting())
      .toBe(false);

    expect(component.questionText())
      .toBe(createdComment.text);
  });

  it('should cancel an outdated submission when the campaign changes', () => {
    component.questionText.set(
      createdComment.text
    );

    component.submitQuestion();

    const request =
      httpMock.expectOne(commentsUrl);

    fixture.componentRef.setInput(
      'campaignId',
      8
    );

    fixture.detectChanges();

    expect(request.cancelled).toBe(true);

    expect(component.questionText()).toBe('');

    expect(component.isSubmitting())
      .toBe(false);

    expect(component.success()).toBeNull();
  });

  it('should cancel pending submissions when the component is destroyed', () => {
    component.questionText.set(
      createdComment.text
    );

    component.submitQuestion();

    const request =
      httpMock.expectOne(commentsUrl);

    fixture.destroy();

    expect(request.cancelled).toBe(true);
  });
});