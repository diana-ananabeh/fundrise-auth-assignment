import {
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { LanguageService } from '../../../core/i18n/language.service';

@Component({
  selector: 'app-dashboard-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard-footer.component.html',
  styleUrl: './dashboard-footer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardFooterComponent {
  protected readonly i18n = inject(LanguageService);
}