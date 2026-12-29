import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { parseProblemDetails } from '../../../../core/errors';
import { ToastService } from '../../../../core/toast/toast.service';
import { FollowService } from '../../services/follow.service';

@Component({
  selector: 'app-follow-button',
  imports: [RouterLink],
  templateUrl: './follow-button.component.html',
  styleUrl: './follow-button.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FollowButtonComponent {
  protected readonly auth = inject(AuthService);
  protected readonly router = inject(Router);
  private readonly followService = inject(FollowService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly campaignId = input.required<number>();
  readonly campaignTitle = input<string>('');
  readonly initialFollowing = input<boolean>(false);
  readonly canFollow = input<boolean>(true);

  protected readonly following = signal<boolean>(false);
  protected readonly pending = signal<boolean>(false);

  constructor() {
    effect(() => {
      this.following.set(this.initialFollowing());
    });
  }

  protected toggle(): void {
    if (this.pending() || !this.canFollow()) return;

    const previous = this.following();
    const nextState = !previous;
    this.following.set(nextState);
    this.pending.set(true);

    if (nextState) {
      this.followService
        .follow(this.campaignId())
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.pending.set(false);
          },
          error: (err) => {
            this.pending.set(false);
            if (err?.status === 409) {
              this.following.set(true);
              this.toast.showInfo('You are already following this campaign.');
              return;
            }
            this.following.set(previous);
            if (err?.status !== 401) {
              this.toast.showError(parseProblemDetails(err).detail);
            }
          },
        });
    } else {
      this.followService
        .unfollow(this.campaignId())
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.pending.set(false);
          },
          error: (err) => {
            this.pending.set(false);
            if (err?.status === 404) {
              this.following.set(false);
              this.toast.showInfo('You are not following this campaign.');
              return;
            }
            this.following.set(previous);
            if (err?.status !== 401) {
              this.toast.showError(parseProblemDetails(err).detail);
            }
          },
        });
    }
  }
}
