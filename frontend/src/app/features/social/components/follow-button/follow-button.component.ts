import { ChangeDetectionStrategy, Component, Input, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { parseProblemDetails } from '../../../../core/errors';
import { ToastService } from '../../../../core/toast/toast.service';
import { FollowService } from '../../services/follow.service';

@Component({
  selector: 'app-follow-button',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './follow-button.component.html',
  styleUrl: './follow-button.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FollowButtonComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly followService = inject(FollowService);
  private readonly toast = inject(ToastService);

  @Input({ required: true }) campaignId!: number;
  @Input() initialFollowing = false;

  protected readonly following = signal<boolean>(false);
  protected readonly pending = signal<boolean>(false);

  ngOnInit(): void {
    this.following.set(this.initialFollowing);
  }

  protected toggle(): void {
    if (this.pending()) return;

    const previous = this.following();
    const nextState = !previous;
    this.following.set(nextState);
    this.pending.set(true);

    const req$ = nextState
      ? this.followService.follow(this.campaignId)
      : this.followService.unfollow(this.campaignId);

    req$.subscribe({
      next: () => {
        this.pending.set(false);
      },
      error: (err) => {
        this.following.set(previous);
        this.pending.set(false);
        this.toast.showError(parseProblemDetails(err).detail);
      }
    });
  }
}
