import { ThemeService } from '../../../core/theme/theme.service';

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationBellComponent } from '../../../features/notifications/components/notification-bell/notification-bell.component';

@Component({
  selector: 'app-dashboard-header',
  standalone: true,
  imports: [RouterLink, NotificationBellComponent],
  templateUrl: './dashboard-header.component.html',
  styleUrl: './dashboard-header.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardHeaderComponent {
  protected readonly themeService = inject(ThemeService);

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly sidebarOpen = input(false);
  readonly sidebarToggle = output<void>();

  protected readonly userMenuOpen = signal(false);

  protected readonly isLoggedIn = computed(() =>
    this.auth.isLoggedIn()
  );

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

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.userMenuOpen()) {
      return;
    }

    const userMenu =
      this.elementRef.nativeElement.querySelector('.nav-user');

    const target = event.target;

    if (
      target instanceof Node &&
      !userMenu?.contains(target)
    ) {
      this.closeUserMenu();
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeUserMenu();
  }
}
