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
import { SKIP_ERROR_TOAST } from '../../../../../core/http/context-tokens';
import { ToastService } from '../../../../../core/toast/toast.service';
import { ConfirmDialogComponent } from '../../../../../shared/ui/confirm-dialog/confirm-dialog';

export type CommentActionRole = 'Admin' | 'CampaignOwner' | 'Backer' | null;

export interface CommentItem {
  id: number;
  campaignId?: number;
  authorId: number;
  authorName?: string;
  text: string;
  parentId: number | null;
  isHidden: boolean;
  createdAt?: string;
  replies?: CommentItem[];
}

@Component({
  selector: 'app-comment-actions',
  standalone: true,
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

  readonly campaignId = input.required<number>();
  readonly comment = input.required<CommentItem>();
  readonly currentUserId = input<number | null>(null);
  readonly currentUserRole = input<CommentActionRole>(null);
  readonly campaignOwnerId = input.required<number>();

  readonly replyCreated = output<CommentItem>();
  readonly commentHidden = output<number>();

  readonly replyText = signal('');
  readonly pendingReply = signal(false);
  readonly pendingHide = signal(false);
  readonly confirmHideOpen = signal(false);

  readonly isOwner = computed(
    () => this.currentUserId() !== null && this.currentUserId() === this.campaignOwnerId(),
  );
  readonly isAdmin = computed(() => this.currentUserRole() === 'Admin');
  readonly canReply = computed(() => this.isOwner());
  readonly canHide = computed(() => this.isOwner() || this.isAdmin());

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
      .post<CommentItem>(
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
          const msg = err.error?.detail || err.error?.title || 'Failed to post reply.';
          this.toast.showError(msg);
        },
      });
  }

  openHideConfirm(): void {
    if (!this.canHide() || this.pendingHide()) {
      return;
    }
    this.confirmHideOpen.set(true);
  }

  closeHideConfirm(): void {
    if (this.pendingHide()) {
      return;
    }
    this.confirmHideOpen.set(false);
  }

  confirmHide(): void {
    if (!this.canHide() || this.pendingHide()) {
      return;
    }

    const commentId = this.comment().id;
    this.pendingHide.set(true);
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
          const msg = err.error?.detail || err.error?.title || 'Failed to hide comment.';
          this.toast.showError(msg);
        },
      });
  }
}
