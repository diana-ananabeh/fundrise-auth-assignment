import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  ViewEncapsulation,
  signal,
  inject,
  computed,
} from '@angular/core';

import {
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { NotificationBellComponent } from '../../features/notifications/components/notification-bell/notification-bell.component';

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './dashboard-layout.html',
  styleUrl: './dashboard-layout.css',
  // None: styles are global on purpose; isolation comes from the .concept-dashboard prefix
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardLayout {
  protected readonly auth = inject(AuthService);

  protected readonly isAdmin = computed(
    () => this.auth.isLoggedIn() && this.auth.role() === 'Admin'
  );

  protected readonly isOwner = computed(
    () => this.auth.isLoggedIn() && this.auth.role() === 'CampaignOwner'
  );

  protected readonly dashboardLink = computed(() => {
    if (this.isAdmin()) {
      return '/admin/dashboard';
    }

    if (this.isOwner()) {
      return '/owner/dashboard';
    }

    return '/campaigns';
  });

  /** Off-canvas sidebar on screens < 992px (replaces Concept's sidebar.js) */
  protected readonly sidebarOpen = signal(false);

  /** "Dashboard" sub-menu (replaces data-bs-toggle="collapse") */
  protected readonly dashboardMenuOpen = signal(true);

  /** Header user dropdown (replaces data-bs-toggle="dropdown") */
  protected readonly userMenuOpen = signal(false);

  protected toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  protected toggleDashboardMenu(): void {
    this.dashboardMenuOpen.update((open) => !open);
  }

  protected toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.sidebarOpen.set(false);
    this.userMenuOpen.set(false);
  }
}