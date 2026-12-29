import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  PRIMARY_OUTLET,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';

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

  protected readonly i18n = inject(LanguageService);
  protected readonly sidebarOpen = signal(false);

  private readonly activeRouteData = toSignal(
    this.router.events.pipe(
      filter(
        (event): event is NavigationEnd =>
          event instanceof NavigationEnd,
      ),
      map(() => this.readDashboardRouteData()),
    ),
    {
      initialValue: this.readDashboardRouteData(),
    },
  );

  private readonly defaultDashboardTitle = computed(() => {
    switch (this.auth.role()) {
      case 'Admin':
        return this.i18n.t('dashboard.title.admin');

      case 'CampaignOwner':
        return this.i18n.t('dashboard.title.owner');

      default:
        return this.i18n.t('dashboard.title.default');
    }
  });

  protected readonly dashboardTitle = computed(() => {
    const data = this.activeRouteData();

    return this.translateMetadata(
      data?.dashboardTitleKey,
      data?.dashboardTitle ?? this.defaultDashboardTitle(),
    );
  });

  protected readonly dashboardBreadcrumb = computed(() => {
    const data = this.activeRouteData();

    return this.translateMetadata(
      data?.dashboardBreadcrumbKey,
      data?.dashboardBreadcrumb ??
        this.i18n.t('dashboard.breadcrumb.overview'),
    );
  });

  protected readonly isDashboardHome = computed(
    () => this.activeRouteData()?.dashboardHome === true,
  );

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

  private translateMetadata(
    key: string | undefined,
    fallback: string,
  ): string {
    if (!key) {
      return fallback;
    }

    const translated = this.i18n.t(key);

    return translated === key ? fallback : translated;
  }

  private readDashboardRouteData(): DashboardRouteData | null {
    let route = this.router.routerState.snapshot.root;
    let metadata: DashboardRouteData | null = null;

    while (true) {
      const data = route.data;

      const title = data['dashboardTitle'];
      const breadcrumb = data['dashboardBreadcrumb'];
      const titleKey = data['dashboardTitleKey'];
      const breadcrumbKey = data['dashboardBreadcrumbKey'];

      if (
        typeof title === 'string' &&
        typeof breadcrumb === 'string'
      ) {
        metadata = {
          dashboardTitle: title,
          dashboardBreadcrumb: breadcrumb,
          dashboardHome: data['dashboardHome'] === true,
          dashboardTitleKey:
            typeof titleKey === 'string' ? titleKey : undefined,
          dashboardBreadcrumbKey:
            typeof breadcrumbKey === 'string'
              ? breadcrumbKey
              : undefined,
        };
      }

      const nextRoute = route.children.find(
        (child) => child.outlet === PRIMARY_OUTLET,
      );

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