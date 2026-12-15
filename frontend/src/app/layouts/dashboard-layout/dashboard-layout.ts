
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  HostListener,
  ViewEncapsulation,
  signal,
} from '@angular/core';

import { RouterLink, RouterOutlet } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';

import { DashboardHeaderComponent } from './dashboard-header/dashboard-header.component';
import { DashboardSidebarComponent } from './dashboard-sidebar/dashboard-sidebar.component';
import { DashboardFooterComponent } from './dashboard-footer/dashboard-footer.component';

@Component({
  selector: 'app-dashboard-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    DashboardHeaderComponent,
    DashboardSidebarComponent,
    DashboardFooterComponent,
  ],
  templateUrl: './dashboard-layout.html',
  styleUrl: './dashboard-layout.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardLayout {
  private readonly auth = inject(AuthService);

  protected readonly sidebarOpen = signal(false);

  protected readonly dashboardTitle = computed(() => {
    switch (this.auth.role()) {
      case 'Admin':
        return 'Admin Dashboard';

      case 'CampaignOwner':
        return 'Campaign Owner Dashboard';

      default:
        return 'FundRise Dashboard';
    }
  });

  protected readonly dashboardLink = computed(() => {
    switch (this.auth.role()) {
      case 'Admin':
        return '/admin/dashboard';

      case 'CampaignOwner':
        return '/owner/dashboard';

      default:
        return '/campaigns';
    }
  });

  protected toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  @HostListener('window:resize')
  protected onWindowResize(): void {
    if (window.innerWidth >= 992) {
      this.closeSidebar();
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeSidebar();
  }
}
