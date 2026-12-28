import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { ThemeService } from '../../../core/theme/theme.service';
import { ProfileService } from '../../../features/profile/services/profile.service';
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
  protected readonly i18n = inject(LanguageService);

  private readonly auth = inject(AuthService);
  private readonly profileService = inject(ProfileService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  readonly sidebarOpen = input(false);
  readonly sidebarToggle = output<void>();

  protected readonly userMenuOpen = signal(false);
  protected readonly photoLoadError = signal(false);
  private loadedForUserId: number | null = null;

  protected readonly isLoggedIn = computed(
    () => this.auth.isLoggedIn(),
  );

  protected readonly userName = computed(
    () =>
      this.auth.userName() ||
      this.i18n.t('dashboard.header.defaultUser'),
  );

  protected readonly userPhotoUrl = computed(() => {
    const url = this.profileService.photoUrl();
    return url && !this.photoLoadError() ? url : null;
  });

  protected readonly userInitials = computed(() => {
    const name = this.auth.userName().trim();
    if (!name) return 'U';
    const parts = name.split(/\s+/);
    return parts.length > 1
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();
  });

  protected readonly userEmail = computed(
    () =>
      this.auth.isLoggedIn()
        ? this.auth.session()?.email ?? ''
        : '',
  );

  protected readonly userRole = computed(
    () => this.auth.role(),
  );

  protected readonly userRoleLabel = computed(() => {
    const role = this.userRole();

    if (!role) {
      return '';
    }

    const key = `dashboard.role.${role}`;
    const translated = this.i18n.t(key);

    return translated === key ? role : translated;
  });

  protected readonly dashboardLink = computed(() => {
    if (this.userRole() === 'Admin') {
      return '/admin/dashboard';
    }

    if (this.userRole() === 'CampaignOwner') {
      return '/owner/dashboard';
    }

    return '/campaigns';
  });

  constructor() {
    effect(() => {
      const session = this.auth.session();
      this.photoLoadError.set(false);

      if (!session || !this.auth.isLoggedIn()) {
        this.loadedForUserId = null;
        this.profileService.clearCachedPhoto();
        return;
      }

      if (this.loadedForUserId !== session.id) {
        this.loadedForUserId = session.id;
        this.profileService
          .getProfile()
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({ error: () => {} });
      }
    });
  }

  protected onAvatarError(): void {
    this.photoLoadError.set(true);
  }

  protected toggleLanguage(): void {
    this.closeUserMenu();
    this.i18n.toggle();
  }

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
    this.profileService.clearCachedPhoto();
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
