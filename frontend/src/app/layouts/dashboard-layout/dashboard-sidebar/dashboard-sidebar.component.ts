import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  PRIMARY_OUTLET,
  Router,
  RouterLink,
  RouterLinkActive,
  type IsActiveMatchOptions,
} from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { LanguageService } from '../../../core/i18n/language.service';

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
  private readonly router = inject(Router);

  protected readonly i18n = inject(LanguageService);

  readonly sidebarOpen = input(false);
  readonly sidebarClose = output<void>();

  protected readonly dashboardMenuOpen = signal(true);

  protected readonly exactLinkOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter(
        (event): event is NavigationEnd =>
          event instanceof NavigationEnd,
      ),
      map((event) => event.urlAfterRedirects),
    ),
    {
      initialValue: this.router.url,
    },
  );

  private readonly currentSegments = computed(() => {
    const urlTree = this.router.parseUrl(this.currentUrl());

    return (
      urlTree.root.children[PRIMARY_OUTLET]?.segments.map(
        (segment) => segment.path,
      ) ?? []
    );
  });

  protected readonly userRole = computed(
    () => this.auth.role(),
  );

  protected readonly isAdmin = computed(
    () => this.userRole() === 'Admin',
  );

  protected readonly isOwner = computed(
    () => this.userRole() === 'CampaignOwner',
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

  protected readonly myCampaignsCurrent = computed<
    'page' | 'location' | null
  >(() => {
    const segments = this.currentSegments();

    if (
      segments[0] !== 'owner' ||
      segments[1] !== 'campaigns'
    ) {
      return null;
    }

    if (segments.length === 2) {
      return 'page';
    }

    if (
      segments.length === 4 &&
      segments[3] === 'edit'
    ) {
      return 'location';
    }

    return null;
  });

  protected readonly campaignReviewCurrent = computed<
    'page' | 'location' | null
  >(() => {
    const segments = this.currentSegments();

    if (
      segments.length === 2 &&
      segments[0] === 'admin' &&
      segments[1] === 'review'
    ) {
      return 'page';
    }

    if (
      segments.length === 4 &&
      segments[0] === 'admin' &&
      segments[1] === 'campaigns' &&
      segments[3] === 'review'
    ) {
      return 'location';
    }

    return null;
  });

  protected toggleDashboardMenu(): void {
    this.dashboardMenuOpen.update((open) => !open);
  }

  protected closeSidebar(): void {
    this.sidebarClose.emit();
  }

  protected onSidebarEscape(): void {
    if (this.sidebarOpen()) {
      this.closeSidebar();
    }
  }
}