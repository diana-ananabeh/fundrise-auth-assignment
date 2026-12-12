import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  ViewEncapsulation,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './dashboard-layout.html',
  styleUrl: './dashboard-layout.css',
  // None: styles are global on purpose; isolation comes from the .concept-dashboard prefix
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardLayout {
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
