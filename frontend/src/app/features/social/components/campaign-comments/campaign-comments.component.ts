
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { resolveApiAssetUrl } from '../../../../core/models/api-helpers';


import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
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

import type {
  Role,
} from '../../../../core/models/role';

import { PaginationComponent } from '../../../../shared/ui/pagination/pagination';

import { StateMessageComponent } from '../../../../shared/ui/state-message/state-message';

import type {
  CommentResponse,
} from '../../models/comment.model';

import { CampaignCommentsService } from '../../services/campaign-comments.service';

import { PostCommentFormComponent } from '../post-comment-form/post-comment-form.component';

import { CommentActionsComponent } from './comment-actions/comment-actions.component';

interface CommentsPageRequest {
  campaignId: number;
  page: number;
}

/**
 * BONUS-12 — Campaign comments and nested replies.
 *
 * Displays paginated top-level comments and visible replies.
 * Supports authenticated question submission.
 *
 * BONUS-13 integration:
 * Reuses CommentActionsComponent for owner replies
 * and owner/admin moderation.
 */
@Component({
  selector: 'app-campaign-comments',
  standalone: true,
  imports: [
    DatePipe,
    PaginationComponent,
    StateMessageComponent,
    PostCommentFormComponent,
    CommentActionsComponent,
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

  private readonly failedAvatarUrls = signal<Set<string>>(new Set());

  // Component integration contract.

  readonly campaignId = input.required<number>();

  readonly campaignOwnerId = input.required<number>();

  readonly campaignStatus = input.required<CampaignStatus>();

  readonly currentUserId = input<number | null>(null);

  readonly currentUserRole = input<Role | null>(null);

  // Comment list state.

  readonly comments = signal<CommentResponse[]>([]);

  readonly loading = signal(true);

  readonly error = signal<string | null>(null);

  // Server-side pagination.

  readonly page = signal(1);

  readonly pageSize = 10;

  readonly totalCount = signal(0);

  readonly totalPages = signal(0);

  // BONUS-13 integration permissions.

  readonly isPublicCampaign = computed(() => {
    const status = this.campaignStatus();

    return (
      status === 'Live' ||
      status === 'Successful' ||
      status === 'Failed'
    );
  });

  /**
   * Only authenticated administrators or the actual
   * campaign owner can access comment actions.
   *
   * Owner actions are limited to public campaigns
   * because CommentActionsComponent does not
   * currently accept a campaign-status input.
   */
  readonly canManageComments = computed(() => {
    const userId = this.currentUserId();

    const role = this.currentUserRole();

    if (
      userId === null ||
      userId <= 0
    ) {
      return false;
    }

    if (role === 'Admin') {
      return true;
    }

    return (
      role === 'CampaignOwner' &&
      userId === this.campaignOwnerId() &&
      this.isPublicCampaign()
    );
  });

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

        // Recover if moderation removes the last
        // comment from the current page.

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
    // switchMap cancels previous pending requests.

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
   * Reload the current page.
   *
   * Used by BONUS-13 reply and moderation actions.
   */
  refreshComments(): void {
    this.loadPage(this.page());
  }

  /**
   * Reload page one after posting a new question.
   */
  onCommentCreated(comment: CommentResponse): void {
    if (comment.campaignId !== this.campaignId()) {
      return;
    }

    this.loadPage(1);
  }

  /**
   * BONUS-13 — Refresh the current page when
   * an owner reply is successfully created.
   */
  onReplyCreated(reply: CommentResponse): void {
    if (reply.campaignId !== this.campaignId()) {
      return;
    }

    this.refreshComments();
  }

  /**
   * BONUS-13 — Refresh visible comments after
   * successful moderation.
   */
  onCommentHidden(commentId: number): void {
    const belongsToCurrentPage =
      this.comments().some(
        (comment) =>
          comment.id === commentId ||
          comment.replies.some(
            (reply) => reply.id === commentId
          )
      );

    if (!belongsToCurrentPage) {
      return;
    }

    this.refreshComments();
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

  authorPhotoUrl(photoUrl: string | null | undefined): string | null {
    const resolved = resolveApiAssetUrl(photoUrl ?? null);
    if (!resolved || this.failedAvatarUrls().has(resolved)) {
      return null;
    }
    return resolved;
  }

  onAvatarError(url: string): void {
    this.failedAvatarUrls.update((set) => {
      const next = new Set(set);
      next.add(url);
      return next;
    });
  }
}
