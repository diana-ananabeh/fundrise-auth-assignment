import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../core/auth/auth.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { ThemeService } from '../../../core/theme/theme.service';
import { ProfileService } from '../../../features/profile/services/profile.service';
import { NotificationBellComponent } from '../../../features/notifications/components/notification-bell/notification-bell.component';

@Component({
  selector: 'app-public-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, NotificationBellComponent],
  templateUrl: './public-header.component.html',
  styleUrl: './public-header.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicHeaderComponent {
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  private readonly profileService = inject(ProfileService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly menuOpen = signal(false);
  protected readonly scrolled = signal(false);
  protected readonly photoLoadError = signal(false);
  private loadedForUserId: number | null = null;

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

  @HostListener('window:scroll')
  protected onWindowScroll(): void {
    this.scrolled.set((typeof window !== 'undefined' ? window.scrollY : 0) > 24);
  }

  protected onAvatarError(): void {
    this.photoLoadError.set(true);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected logout(): void {
    this.profileService.clearCachedPhoto();
    this.auth.logout();
    this.closeMenu();
  }
}
