import { ChangeDetectionStrategy, Component, OnDestroy, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  templateUrl: './notification-bell.component.html',
  styleUrl: './notification-bell.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationBellComponent implements OnDestroy {
  protected readonly auth = inject(AuthService);
  protected readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);

  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private activeSub: Subscription | null = null;

  constructor() {
    effect(() => {
      if (this.auth.isLoggedIn()) {
        this.startPolling();
      } else {
        this.stopPolling();
        this.notificationService.unreadCount.set(0);
      }
    });
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  protected openNotifications(): void {
    this.router.navigate(['/notifications']);
  }

  protected formatCount(count: number): string {
    return count > 99 ? '99+' : String(count);
  }

  private startPolling(): void {
    this.stopPolling();
    this.fetchCount();
    this.pollTimer = setInterval(() => {
      if (this.auth.isLoggedIn()) {
        this.fetchCount();
      } else {
        this.stopPolling();
      }
    }, 30_000);
  }

  private fetchCount(): void {
    this.activeSub?.unsubscribe();
    this.activeSub = this.notificationService.getUnreadCount().subscribe({
      error: () => {
        // Handled by global authInterceptor
      },
    });
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.activeSub?.unsubscribe();
    this.activeSub = null;
  }
}
