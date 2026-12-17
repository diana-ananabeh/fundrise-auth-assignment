import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { environment } from '../../../../../../environments/environment';
import { parseProblemDetails } from '../../../../../core/errors';
import { SKIP_ERROR_TOAST } from '../../../../../core/http/context-tokens';
import { Role } from '../../../../../core/models/role';
import { ToastService } from '../../../../../core/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../../shared/ui/confirm-dialog/confirm-dialog';
import { CommentResponse } from '../../../models/comment.model';

export type { CommentResponse };

@Component({
  selector: 'app-comment-actions',
  imports: [ConfirmDialogComponent],
  templateUrl: './comment-actions.component.html',
  styleUrl: './comment-actions.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentActionsComponent {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly apiUrl = environment.apiUrl;

  readonly comment = input.required<CommentResponse>();
  readonly currentUserId = input<number | null>(null);
  readonly currentUserRole = input<Role | null>(null);
  readonly campaignOwnerId = input.required<number>();

  readonly replyCreated = output<CommentResponse>();
  readonly commentHidden = output<number>();

  readonly replyText = signal('');
  readonly pendingReply = signal(false);
  readonly pendingHide = signal(false);
  readonly confirmHideOpen = signal(false);
  readonly hideError = signal<string | null>(null);

  private readonly isOwnerMatch = computed(
    () =>
      this.currentUserRole() === 'CampaignOwner' &&
      this.currentUserId() !== null &&
      this.currentUserId() === this.campaignOwnerId(),
  );

  readonly canReply = computed(() => this.isOwnerMatch() && this.comment().parentId === null);

  readonly canHide = computed(() => this.currentUserRole() === 'Admin' || this.isOwnerMatch());

  onReplyInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement | null;
    this.replyText.set(target?.value ?? '');
  }

  submitReply(): void {
    const text = this.replyText().trim();
    if (!this.canReply() || !text || this.pendingReply()) {
      return;
    }

    this.pendingReply.set(true);
    this.http
      .post<CommentResponse>(
        `${this.apiUrl}/comments/${this.comment().id}/reply`,
        { text },
        { context: new HttpContext().set(SKIP_ERROR_TOAST, true) },
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.pendingReply.set(false);
          this.replyText.set('');
          this.replyCreated.emit(created);
          this.toast.showSuccess('Reply posted.');
        },
        error: (err: HttpErrorResponse) => {
          this.pendingReply.set(false);
          if (err.status === 0) {
            this.toast.showError('Failed to post reply.');
            return;
          }
          const parsed = parseProblemDetails(err);
          const msg = parsed.fieldErrors['text']?.[0] || parsed.detail;
          this.toast.showError(msg);
        },
      });
  }

  openHideConfirm(): void {
    if (!this.canHide() || this.pendingHide()) {
      return;
    }
    this.hideError.set(null);
    this.confirmHideOpen.set(true);
  }

  closeHideConfirm(): void {
    if (this.pendingHide()) {
      return;
    }
    this.hideError.set(null);
    this.confirmHideOpen.set(false);
  }

  confirmHide(): void {
    if (!this.canHide() || this.pendingHide()) {
      return;
    }

    const commentId = this.comment().id;
    this.pendingHide.set(true);
    this.hideError.set(null);
    this.http
      .patch<void>(
        `${this.apiUrl}/comments/${commentId}/hide`,
        {},
        { context: new HttpContext().set(SKIP_ERROR_TOAST, true) },
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.pendingHide.set(false);
          this.confirmHideOpen.set(false);
          this.commentHidden.emit(commentId);
          this.toast.showSuccess('Comment hidden.');
        },
        error: (err: HttpErrorResponse) => {
          this.pendingHide.set(false);
          if (err.status === 0) {
            this.hideError.set('Failed to hide comment.');
            return;
          }
          const parsed = parseProblemDetails(err);
          this.hideError.set(parsed.detail);
        },
      });
  }
}
