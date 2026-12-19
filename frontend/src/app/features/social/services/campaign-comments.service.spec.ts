import {
  HttpErrorResponse,
  provideHttpClient,
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import { TestBed } from '@angular/core/testing';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { environment } from '../../../../environments/environment';

import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

import type {
  PagedResult,
} from '../../../core/models/paged-result';

import type {
  CommentResponse,
  CreateCommentRequest,
} from '../models/comment.model';

import { CampaignCommentsService } from './campaign-comments.service';

describe('CampaignCommentsService', () => {
  let service: CampaignCommentsService;

  let httpMock: HttpTestingController;

  const campaignId = 7;

  const commentsUrl =
    `${environment.apiUrl}/campaigns/${campaignId}/comments`;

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

  const comment: CommentResponse = {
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

  const pagedComments: PagedResult<CommentResponse> = {
    items: [comment],
    totalCount: 1,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(
      CampaignCommentsService
    );

    httpMock = TestBed.inject(
      HttpTestingController
    );
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should retrieve comments using default pagination', () => {
    service.getComments(campaignId).subscribe();

    const request = httpMock.expectOne(
      `${commentsUrl}?page=1&pageSize=10`
    );

    expect(request.request.method).toBe('GET');

    expect(
      request.request.params.get('page')
    ).toBe('1');

    expect(
      request.request.params.get('pageSize')
    ).toBe('10');

    expect(
      request.request.context.get(SKIP_ERROR_TOAST)
    ).toBe(true);

    request.flush(pagedComments);
  });

  it('should retrieve comments using custom pagination', () => {
    service.getComments(
      campaignId,
      2,
      5
    ).subscribe();

    const request = httpMock.expectOne(
      `${commentsUrl}?page=2&pageSize=5`
    );

    expect(request.request.method).toBe('GET');

    expect(
      request.request.params.get('page')
    ).toBe('2');

    expect(
      request.request.params.get('pageSize')
    ).toBe('5');

    request.flush({
      items: [],
      totalCount: 5,
      page: 2,
      pageSize: 5,
      totalPages: 1,
    });
  });

  it('should preserve nested replies and top-level pagination metadata', () => {
    let result:
      PagedResult<CommentResponse> | undefined;

    service.getComments(campaignId).subscribe(
      (response) => {
        result = response;
      }
    );

    const request = httpMock.expectOne(
      `${commentsUrl}?page=1&pageSize=10`
    );

    request.flush(pagedComments);

    expect(result).toEqual(pagedComments);

    expect(result?.items.length).toBe(1);

    expect(result?.totalCount).toBe(1);

    expect(
      result?.items[0].replies
    ).toEqual([ownerReply]);

    expect(
      result?.items[0].replies[0].parentId
    ).toBe(comment.id);
  });

  it('should return an empty paginated response when no comments exist', () => {
    const emptyResponse: PagedResult<CommentResponse> = {
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    };

    let result:
      PagedResult<CommentResponse> | undefined;

    service.getComments(campaignId).subscribe(
      (response) => {
        result = response;
      }
    );

    const request = httpMock.expectOne(
      `${commentsUrl}?page=1&pageSize=10`
    );

    request.flush(emptyResponse);

    expect(result).toEqual(emptyResponse);

    expect(result?.items).toEqual([]);

    expect(result?.totalCount).toBe(0);
  });

  it('should post a top-level comment with the correct request body', () => {
    const body: CreateCommentRequest = {
      text: 'How can I receive project updates?',
    };

    const createdComment: CommentResponse = {
      id: 3,
      campaignId: 7,
      userId: 10,
      userName: 'Demo Backer',
      userPhotoUrl: null,
      parentId: null,
      text: body.text,
      createdAt: '2026-12-19T12:00:00Z',
      replies: [],
    };

    let result: CommentResponse | undefined;

    service.createComment(
      campaignId,
      body
    ).subscribe((response) => {
      result = response;
    });

    const request = httpMock.expectOne(
      commentsUrl
    );

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual({
      text: body.text,
    });

    expect(
      request.request.body.parentId
    ).toBeUndefined();

    expect(
      request.request.context.get(SKIP_ERROR_TOAST)
    ).toBe(true);

    request.flush(createdComment, {
      status: 201,
      statusText: 'Created',
    });

    expect(result).toEqual(createdComment);

    expect(result?.parentId).toBeNull();

    expect(result?.replies).toEqual([]);
  });

  it('should propagate errors when retrieving comments fails', () => {
    let receivedError:
      HttpErrorResponse | undefined;

    service.getComments(campaignId).subscribe({
      next: () => {
        throw new Error(
          'Expected the request to fail.'
        );
      },
      error: (error: HttpErrorResponse) => {
        receivedError = error;
      },
    });

    const request = httpMock.expectOne(
      `${commentsUrl}?page=1&pageSize=10`
    );

    request.flush(
      {
        detail: 'Unable to retrieve comments.',
      },
      {
        status: 500,
        statusText: 'Internal Server Error',
      }
    );

    expect(receivedError?.status).toBe(500);

    expect(receivedError?.error.detail)
      .toBe('Unable to retrieve comments.');
  });

  it('should propagate comment validation errors', () => {
    let receivedError:
      HttpErrorResponse | undefined;

    service.createComment(
      campaignId,
      {
        text: '',
      }
    ).subscribe({
      next: () => {
        throw new Error(
          'Expected the request to fail.'
        );
      },
      error: (error: HttpErrorResponse) => {
        receivedError = error;
      },
    });

    const request = httpMock.expectOne(
      commentsUrl
    );

    request.flush(
      {
        errors: {
          Text: [
            'Comment text is required.',
          ],
        },
      },
      {
        status: 400,
        statusText: 'Bad Request',
      }
    );

    expect(receivedError?.status).toBe(400);

    expect(
      receivedError?.error.errors.Text
    ).toEqual([
      'Comment text is required.',
    ]);
  });

  it('should propagate unauthorized errors when posting a comment', () => {
    let receivedError:
      HttpErrorResponse | undefined;

    service.createComment(
      campaignId,
      {
        text: 'When will the campaign finish?',
      }
    ).subscribe({
      next: () => {
        throw new Error(
          'Expected the request to fail.'
        );
      },
      error: (error: HttpErrorResponse) => {
        receivedError = error;
      },
    });

    const request = httpMock.expectOne(
      commentsUrl
    );

    request.flush(
      {
        detail: 'You must be logged in to post comments.',
      },
      {
        status: 401,
        statusText: 'Unauthorized',
      }
    );

    expect(receivedError?.status).toBe(401);
  });
});