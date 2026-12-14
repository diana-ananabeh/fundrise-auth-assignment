import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import {
  RouterLink,
  RouterLinkActive,
} from '@angular/router';

@Component({
  selector: 'app-dashboard-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './dashboard-sidebar.component.html',
  styleUrl: './dashboard-sidebar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardSidebarComponent {
  readonly sidebarOpen = input(false);

  readonly sidebarClose = output<void>();

  protected readonly dashboardMenuOpen = signal(true);

  protected toggleDashboardMenu(): void {
    this.dashboardMenuOpen.update((open) => !open);
  }

  protected closeSidebar(): void {
    this.sidebarClose.emit();
  }
}