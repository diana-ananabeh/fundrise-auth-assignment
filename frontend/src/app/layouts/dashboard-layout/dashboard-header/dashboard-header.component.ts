import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
  HostListener,
} from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard-header',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard-header.component.html',
  styleUrl: './dashboard-header.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardHeaderComponent {
  readonly sidebarOpen = input(false);

  readonly sidebarToggle = output<void>();

  protected readonly userMenuOpen = signal(false);

  protected toggleSidebar(): void {
    this.sidebarToggle.emit();
  }

  protected toggleUserMenu(): void {
    this.userMenuOpen.update((open) => !open);
  }

  protected closeUserMenu(): void {
    this.userMenuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeUserMenu();
  }
}