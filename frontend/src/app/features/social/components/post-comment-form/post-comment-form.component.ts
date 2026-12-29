import { HttpErrorResponse } from '@angular/common/http';

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { RouterLink } from '@angular/router';

import {
  Subscription,
  finalize,
} from 'rxjs';

import { parseProblemDetails } from '../../../../core/errors';

import type {
  CampaignStatus,
} from '../../../../core/models/campaign-status';

import {
  COMMENT_MAX_LENGTH,
} from '../../models/comment.model';

import type {
  CommentResponse,
} from '../../models/comment.model';

import { CampaignCommentsService } from '../../services/campaign-comments.service';

@Component({
  selector: 'app-post-comment-form',
  standalone: true,
  imports: [
    RouterLink,
  ],
  templateUrl: './post-comment-form.component.html',
  styleUrl: './post-comment-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostCommentFormComponent {
  private readonly commentsService = inject(
    CampaignCommentsService
  );

  private readonly destroyRef = inject(DestroyRef);

  private submission?: Subscription;

  // Integration inputs.

  readonly campaignId = input.required<number>();

  readonly campaignStatus =
    input.required<CampaignStatus>();

  readonly currentUserId =
    input<number | null>(null);

  // Notify the comments list after successful submission.

  readonly commentCreated = output<CommentResponse>();

  // Form state.

  readonly questionText = signal('');

  readonly isSubmitting = signal(false);

  readonly submitted = signal(false);

  readonly error = signal<string | null>(null);

  readonly success = signal<string | null>(null);

  readonly maxLength = COMMENT_MAX_LENGTH;

  readonly questionId = computed(
    () => `campaign-question-${this.campaignId()}`
  );

  readonly characterCount = computed(
    () => this.questionText().length
  );

  readonly isAuthenticated = computed(() => {
    const userId = this.currentUserId();

    return userId !== null && userId > 0;
  });

  // Match the backend public campaign rules.

  readonly isPublicCampaign = computed(() => {
    const status = this.campaignStatus();

    return (
      status === 'Live' ||
      status === 'Successful' ||
      status === 'Failed'
    );
  });

  readonly canPost = computed(
    () =>
      this.isAuthenticated() &&
      this.isPublicCampaign()
  );

  // Validate the original length before trimming,
  // matching backend validation.

  readonly validationError = computed<string | null>(
    () => {
      const text = this.questionText();

      if (!text.trim()) {
        return 'Comment text is required.';
      }

      if (text.length > this.maxLength) {
        return `Comment text must not exceed ${this.maxLength} characters.`;
      }

      return null;
    }
  );

  constructor() {
    // Clear form state and cancel an outdated submission
    // when the campaign or authenticated user changes.

    effect(() => {
      this.campaignId();

      this.currentUserId();

      untracked(() => {
        this.submission?.unsubscribe();

        this.questionText.set('');

        this.submitted.set(false);

        this.error.set(null);

        this.success.set(null);

        this.isSubmitting.set(false);
      });
    });
  }

  onQuestionInput(event: Event): void {
    const target =
      event.target as HTMLTextAreaElement;

    this.questionText.set(target.value);

    this.error.set(null);

    this.success.set(null);
  }

  submitQuestion(event?: Event): void {
    event?.preventDefault();

    // Prevent unauthorized and duplicate submissions.

    if (
      !this.canPost() ||
      this.isSubmitting()
    ) {
      return;
    }

    this.submitted.set(true);

    this.error.set(null);

    this.success.set(null);

    if (this.validationError()) {
      return;
    }

    const campaignId = this.campaignId();

    const userId = this.currentUserId();

    const text = this.questionText().trim();

    this.isSubmitting.set(true);

    this.submission = this.commentsService
      .createComment(
        campaignId,
        { text }
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isSubmitting.set(false);
        })
      )
      .subscribe({
        next: (comment) => {
          // Ignore responses belonging to an outdated form.

          if (
            this.campaignId() !== campaignId ||
            this.currentUserId() !== userId
          ) {
            return;
          }

          this.questionText.set('');

          this.submitted.set(false);

          this.success.set(
            'Your question was posted successfully.'
          );

          this.commentCreated.emit(comment);
        },

        error: (error: unknown) => {
          if (
            this.campaignId() !== campaignId ||
            this.currentUserId() !== userId
          ) {
            return;
          }

          this.error.set(
            this.getSubmissionError(error)
          );
        },
      });
  }

  private getSubmissionError(
    error: unknown
  ): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 0:
          return 'Unable to connect to the server. Please try again.';

        case 401:
          return 'Your session has expired. Please log in again.';

        case 403:
          return 'You are not allowed to post questions on this campaign.';

        case 404:
          return 'This campaign could not be found.';
      }
    }

    const parsed = parseProblemDetails(error);

    return (
      parsed.fieldErrors['text']?.[0] ||
      parsed.detail ||
      'Unable to post your question.'
    );
  }
}