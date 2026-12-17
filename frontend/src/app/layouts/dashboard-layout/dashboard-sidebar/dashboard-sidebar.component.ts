import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import {
  RouterLink,
  RouterLinkActive,
} from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-dashboard-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './dashboard-sidebar.component.html',
  styleUrl: './dashboard-sidebar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardSidebarComponent {
  private readonly auth = inject(AuthService);

  readonly sidebarOpen = input(false);

  readonly sidebarClose = output<void>();

  protected readonly dashboardMenuOpen = signal(true);

  protected readonly userRole = computed(() =>
    this.auth.role()
  );

  protected readonly isAdmin = computed(() =>
    this.userRole() === 'Admin'
  );

  protected readonly isOwner = computed(() =>
    this.userRole() === 'CampaignOwner'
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

  protected toggleDashboardMenu(): void {
    this.dashboardMenuOpen.update((open) => !open);
  }

  protected closeSidebar(): void {
    this.sidebarClose.emit();
  }
}