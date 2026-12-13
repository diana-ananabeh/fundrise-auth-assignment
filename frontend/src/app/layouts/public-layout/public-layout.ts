import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { PublicHeaderComponent } from './public-header/public-header.component';
import { PublicFooterComponent } from './public-footer/public-footer.component';

@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, PublicHeaderComponent, PublicFooterComponent],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.css',
  // None: styles are global on purpose; isolation comes from the .hw-public prefix
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayout {
  /** Sample campaign data for the FE-02 test card */
  protected readonly raised = 23400;
  protected readonly goal = 30000;
  protected readonly progress = Math.round((this.raised / this.goal) * 100);
}
