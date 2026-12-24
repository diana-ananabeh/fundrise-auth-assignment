
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  HostListener,
  ViewEncapsulation,
  signal,
} from '@angular/core';

import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';

import { toSignal } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { ThemeService } from '../../core/theme/theme.service';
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
  private readonly router = inject(Router);

  // Restore and synchronize the saved application theme.

  protected readonly theme = inject(ThemeService).theme;

  // Track route navigation.

  private readonly navigation = toSignal(
    this.router.events.pipe(
      filter(
        (event): event is NavigationEnd =>
          event instanceof NavigationEnd,
      ),
    ),
  );

  protected readonly sidebarOpen = signal(false);

  // Default dashboard title based on the current role.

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

  // Dashboard navigation link based on the current role.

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

  // Dynamic heading, description and breadcrumb.

  protected readonly pageInfo = computed(() => {
    this.navigation();

    let route: ActivatedRouteSnapshot | null =
      this.router.routerState.snapshot.root;

    let heading = this.dashboardTitle();

    let description =
      'Welcome to the FundRise management dashboard.';

    let breadcrumb = 'Overview';

    while (route) {
      const data = route.data;

      heading = data['heading'] ?? heading;
      description = data['description'] ?? description;
      breadcrumb = data['breadcrumb'] ?? breadcrumb;

      route = route.firstChild;
    }

    return {
      heading,
      description,
      breadcrumb,
    };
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
