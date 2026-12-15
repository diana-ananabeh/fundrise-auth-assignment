import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  HostListener,
} from '@angular/core';

import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationBellComponent } from '../../../features/notifications/components/notification-bell/notification-bell.component';
@Component({
  selector: 'app-dashboard-header',
  standalone: true,
 imports: [
  RouterLink,
  NotificationBellComponent,
],
  templateUrl: './dashboard-header.component.html',
  styleUrl: './dashboard-header.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardHeaderComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly sidebarOpen = input(false);

  readonly sidebarToggle = output<void>();

  protected readonly userMenuOpen = signal(false);

  protected readonly userName = computed(() =>
    this.auth.userName() || 'Dashboard User'
  );

  protected readonly userEmail = computed(() =>
    this.auth.isLoggedIn()
      ? this.auth.session()?.email ?? ''
      : ''
  );

  protected readonly userRole = computed(() =>
    this.auth.role()
  );

  protected readonly dashboardLink = computed(() => {
    if (this.userRole() === 'Admin') {
      return '/admin/dashboard';
    }

    if (this.userRole() === 'CampaignOwner') {
      return '/owner/dashboard';
    }

    return '/campaigns';
  });

  protected toggleSidebar(): void {
    this.closeUserMenu();
    this.sidebarToggle.emit();
  }

  protected toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  protected closeUserMenu(): void {
    this.userMenuOpen.set(false);
  }

  protected logout(): void {
    this.closeUserMenu();
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
protected readonly isLoggedIn = computed(() =>
  this.auth.isLoggedIn()
);
  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeUserMenu();
  }

}