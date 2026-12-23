import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  HostListener,
  ViewEncapsulation,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, PRIMARY_OUTLET, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import type { DashboardRouteData } from './dashboard-route-data';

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

  protected readonly sidebarOpen = signal(false);

  /**
   * Reads the active route metadata initially and
   * after every successful navigation.
   */
  private readonly activeRouteData = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.readDashboardRouteData()),
    ),
    {
      initialValue: this.readDashboardRouteData(),
    },
  );

  /**
   * Role-based fallback when route metadata
   * is not available.
   */
  private readonly defaultDashboardTitle = computed(() => {
    switch (this.auth.role()) {
      case 'Admin':
        return 'Admin Dashboard';

      case 'CampaignOwner':
        return 'Campaign Owner Dashboard';

      default:
        return 'FundRise Dashboard';
    }
  });

  /**
   * Page-specific title from the current route.
   */
  protected readonly dashboardTitle = computed(
    () => this.activeRouteData()?.dashboardTitle ?? this.defaultDashboardTitle(),
  );

  /**
   * Current breadcrumb label from route metadata.
   */
  protected readonly dashboardBreadcrumb = computed(
    () => this.activeRouteData()?.dashboardBreadcrumb ?? 'Overview',
  );

  /**
   * Prevents duplicate Dashboard / Dashboard
   * breadcrumbs on the main dashboard page.
   */
  protected readonly isDashboardHome = computed(
    () => this.activeRouteData()?.dashboardHome === true,
  );

  /**
   * Dashboard destination based on the current role.
   */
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

  /**
   * Traverses the active primary route tree and uses
   * metadata from the deepest matching route.
   */
  private readDashboardRouteData(): DashboardRouteData | null {
    let route = this.router.routerState.snapshot.root;
    let metadata: DashboardRouteData | null = null;

    while (true) {
      const data = route.data;

      const title = data['dashboardTitle'];
      const breadcrumb = data['dashboardBreadcrumb'];

      if (typeof title === 'string' && typeof breadcrumb === 'string') {
        metadata = {
          dashboardTitle: title,
          dashboardBreadcrumb: breadcrumb,
          dashboardHome: data['dashboardHome'] === true,
        };
      }

      const nextRoute = route.children.find((child) => child.outlet === PRIMARY_OUTLET);

      if (!nextRoute) {
        break;
      }

      route = nextRoute;
    }

    return metadata;
  }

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
