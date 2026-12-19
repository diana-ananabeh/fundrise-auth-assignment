
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  Subject,
  catchError,
  map,
  of,
  switchMap,
} from 'rxjs';

import { parseProblemDetails } from '../../../../core/errors';

import type {
  CampaignStatus,
} from '../../../../core/models/campaign-status';

import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';

import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';

import type {
  CommentResponse,
} from '../../models/comment.model';

import { CampaignCommentsService } from '../../services/campaign-comments.service';

import { PostCommentFormComponent } from '../post-comment-form/post-comment-form.component';

interface CommentsPageRequest {
  campaignId: number;
  page: number;
}

/**
 * BONUS-12 — Campaign comments and nested replies.
 *
 * Displays paginated top-level comments and their visible replies.
 * Allows authenticated users to submit questions.
 */
@Component({
  selector: 'app-campaign-comments',
  standalone: true,
  imports: [
    DatePipe,
    PaginationComponent,
    StateMessageComponent,
    PostCommentFormComponent,
  ],
  templateUrl: './campaign-comments.component.html',
  styleUrl: './campaign-comments.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampaignCommentsComponent {
  private readonly commentsService = inject(
    CampaignCommentsService
  );

  private readonly destroyRef = inject(DestroyRef);

  private readonly loadRequests =
    new Subject<CommentsPageRequest>();

  // Component integration contract.

  readonly campaignId = input.required<number>();

  readonly campaignOwnerId = input.required<number>();

  readonly campaignStatus = input.required<CampaignStatus>();

  readonly currentUserId = input<number | null>(null);

  // Comment list state.

  readonly comments = signal<CommentResponse[]>([]);

  readonly loading = signal(true);

  readonly error = signal<string | null>(null);

  // Server-side pagination.

  readonly page = signal(1);

  readonly pageSize = 10;

  readonly totalCount = signal(0);

  readonly totalPages = signal(0);

  constructor() {
    this.loadRequests
      .pipe(
        switchMap((request) => {
          this.loading.set(true);
          this.error.set(null);
          this.comments.set([]);

          return this.commentsService
            .getComments(
              request.campaignId,
              request.page,
              this.pageSize
            )
            .pipe(
              map((response) => ({
                response,
                error: null,
              })),

              catchError((error: unknown) =>
                of({
                  response: null,
                  error: this.getErrorMessage(error),
                })
              )
            );
        }),

        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ response, error }) => {
        if (error) {
          this.error.set(error);

          this.loading.set(false);

          return;
        }

        if (!response) {
          this.loading.set(false);

          return;
        }

        this.totalCount.set(response.totalCount);

        this.totalPages.set(response.totalPages);

        // Recover if the requested page no longer exists.

        if (
          response.totalPages > 0 &&
          response.page > response.totalPages
        ) {
          this.loadPage(response.totalPages);

          return;
        }

        this.comments.set(response.items);

        this.page.set(
          response.totalPages === 0
            ? 1
            : response.page
        );

        this.loading.set(false);
      });

    // Reload whenever the campaign input changes.
    // switchMap cancels the previous pending request.

    effect(() => {
      const campaignId = this.campaignId();

      untracked(() => {
        this.page.set(1);

        this.totalCount.set(0);

        this.totalPages.set(0);

        this.loadRequests.next({
          campaignId,
          page: 1,
        });
      });
    });
  }

  /**
   * Navigate between pages of top-level comments.
   */
  onPageChange(newPage: number): void {
    if (
      this.loading() ||
      !Number.isInteger(newPage) ||
      newPage < 1 ||
      newPage > this.totalPages() ||
      newPage === this.page()
    ) {
      return;
    }

    this.loadPage(newPage);
  }

  /**
   * Public refresh method for BONUS-13
   * reply and moderation actions.
   */
  refreshComments(): void {
    this.loadPage(this.page());
  }

  /**
   * Reload page one after posting a question
   * so the newest question is visible.
   *
   * Ignore events belonging to a different campaign.
   */
  onCommentCreated(comment: CommentResponse): void {
    if (comment.campaignId !== this.campaignId()) {
      return;
    }

    this.loadPage(1);
  }

  /**
   * Return short initials for author avatars.
   */
  authorInitials(name: string): string {
    return (
      name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join('')
        .toUpperCase() || '?'
    );
  }

  /**
   * Identify comments written by the campaign owner.
   */
  isOwnerComment(comment: CommentResponse): boolean {
    return comment.userId === this.campaignOwnerId();
  }

  private loadPage(page: number): void {
    this.page.set(page);

    this.loadRequests.next({
      campaignId: this.campaignId(),
      page,
    });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          return 'Unable to connect to the server.';

        case 401:
          return 'Please log in to view these comments.';

        case 403:
          return 'You do not have permission to view these comments.';

        case 404:
          return 'This campaign could not be found.';
      }
    }

    return (
      parseProblemDetails(error).detail ||
      'Unable to load campaign comments.'
    );
  }
}
