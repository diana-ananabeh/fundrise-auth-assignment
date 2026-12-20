import {
  HttpClient,
  HttpContext,
  HttpParams,
} from '@angular/common/http';

import {
  Injectable,
  inject,
} from '@angular/core';

import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';

import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

import type {
  PagedResult,
} from '../../../core/models/paged-result';

import type {
  CommentResponse,
  CreateCommentRequest,
} from '../models/comment.model';

/**
 * BONUS-12 — Campaign comments API integration.
 *
 * Retrieves paginated top-level comments with nested replies
 * and creates new top-level questions.
 *
 * Reply creation and moderation are handled separately
 * by BONUS-13.
 */
@Injectable({
  providedIn: 'root',
})
export class CampaignCommentsService {
  private readonly http = inject(HttpClient);

  private readonly baseUrl =
    `${environment.apiUrl}/campaigns`;

  /**
   * Retrieve a page of visible campaign comments.
   *
   * Pagination applies to top-level comments only.
   * Replies are included in their parent comments.
   */
  getComments(
    campaignId: number,
    page = 1,
    pageSize = 10
  ): Observable<PagedResult<CommentResponse>> {
    const params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    return this.http.get<PagedResult<CommentResponse>>(
      `${this.baseUrl}/${campaignId}/comments`,
      {
        params,
        context: new HttpContext().set(
          SKIP_ERROR_TOAST,
          true
        ),
      }
    );
  }

  /**
   * Create a new top-level campaign question.
   */
  createComment(
    campaignId: number,
    request: CreateCommentRequest
  ): Observable<CommentResponse> {
    return this.http.post<CommentResponse>(
      `${this.baseUrl}/${campaignId}/comments`,
      {
        text: request.text,
      },
      {
        context: new HttpContext().set(
          SKIP_ERROR_TOAST,
          true
        ),
      }
    );
  }
}