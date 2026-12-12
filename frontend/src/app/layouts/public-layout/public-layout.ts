import { ChangeDetectionStrategy, Component, ViewEncapsulation, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.css',
  // None: styles are global on purpose; isolation comes from the .hw-public prefix
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayout {
  /** Mobile navbar menu (replaces Bootstrap's collapse JS) */
  protected readonly menuOpen = signal(false);

  /** Sample campaign data for the FE-02 test card */
  protected readonly raised = 23400;
  protected readonly goal = 30000;
  protected readonly progress = Math.round((this.raised / this.goal) * 100);

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
