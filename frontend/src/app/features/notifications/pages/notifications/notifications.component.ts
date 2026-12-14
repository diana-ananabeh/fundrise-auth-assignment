import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NotificationResponse } from '../../../../core/models/notification.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotificationsComponent implements OnInit {
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly items = signal<NotificationResponse[]>([]);
  protected readonly loading = signal<boolean>(true);
  protected readonly error = signal<string | null>(null);
  protected readonly unreadOnly = signal<boolean>(false);
  protected readonly page = signal<number>(1);
  protected readonly pageSize = 10;
  protected readonly totalPages = signal<number>(1);
  private readonly markingIds = new Set<number>();

  ngOnInit(): void {
    this.loadNotifications();
  }

  protected retry(): void {
    this.loadNotifications();
  }

  protected toggleUnreadOnly(): void {
    this.unreadOnly.update((v) => !v);
    this.page.set(1);
    this.loadNotifications();
  }

  protected markAllAsRead(): void {
    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.toast.showSuccess('All notifications marked as read.');
        this.loadNotifications();
      },
      error: () => {
        this.toast.showError('Failed to mark all notifications as read.');
      }
    });
  }

  protected prevPage(): void {
    if (this.page() > 1) {
      this.page.update((p) => p - 1);
      this.loadNotifications();
    }
  }

  protected nextPage(): void {
    if (this.page() < this.totalPages()) {
      this.page.update((p) => p + 1);
      this.loadNotifications();
    }
  }

  protected onNotificationClick(item: NotificationResponse): void {
    if (item.isRead) {
      this.navigateSafely(item.link);
      return;
    }

    if (this.markingIds.has(item.id)) return;
    this.markingIds.add(item.id);

    this.notificationService.markAsRead(item.id).subscribe({
      next: () => {
        this.markingIds.delete(item.id);
        this.items.update((list) =>
          list.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        this.navigateSafely(item.link);
      },
      error: () => {
        this.markingIds.delete(item.id);
        this.toast.showError('Failed to mark notification as read.');
      }
    });
  }

  protected formatTimeAgo(dateStr: string): string {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const mins = Math.max(1, Math.floor(diffMs / 60_000));
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  private loadNotifications(): void {
    this.loading.set(true);
    this.error.set(null);
    this.notificationService
      .getNotifications(this.page(), this.pageSize, this.unreadOnly())
      .subscribe({
        next: (res) => {
          this.items.set(res.items ?? []);
          this.totalPages.set(Math.max(1, res.totalPages ?? 1));
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Failed to load notifications. Please try again.');
          this.loading.set(false);
        }
      });
  }

  private navigateSafely(rawLink?: string | null): void {
    if (!rawLink || rawLink.trim().length === 0) return;

    const link = rawLink.trim();
    const lower = link.toLowerCase();

    if (
      lower.startsWith('http://') ||
      lower.startsWith('https://') ||
      lower.startsWith('//') ||
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.includes('://') ||
      !link.startsWith('/')
    ) {
      console.warn('[Notifications] Rejected unsafe or external link:', link);
      return;
    }

    const campaignMatch = /^\/campaigns\/(\d+)\/?$/.exec(link);
    if (campaignMatch) {
      this.router.navigate(['/campaigns', campaignMatch[1]]);
      return;
    }

    const updatesMatch = /^\/campaigns\/(\d+)\/updates\/?$/.exec(link);
    if (updatesMatch) {
      this.router.navigate(['/campaigns', updatesMatch[1]], { fragment: 'updates' });
      return;
    }

    const adminReviewMatch = /^\/admin\/campaigns\/(\d+)\/review\/?$/.exec(link);
    if (adminReviewMatch) {
      this.router.navigate(['/admin/campaigns', adminReviewMatch[1], 'review']);
      return;
    }

    if (/^\/my-pledges\/?$/.test(link)) {
      this.router.navigate(['/my-pledges']);
      return;
    }

    if (/^\/notifications\/?$/.test(link)) {
      this.router.navigate(['/notifications']);
      return;
    }

    console.warn('[Notifications] Link not in whitelist, ignoring:', link);
  }
}
