import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../../../core/i18n/language.service';

@Component({
  selector: 'app-hw-how-it-works',
  templateUrl: "./hw-how-it-works.component.html",
  styleUrl: "./hw-how-it-works.component.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwHowItWorksComponent {
  protected readonly i18n = inject(LanguageService);
}
