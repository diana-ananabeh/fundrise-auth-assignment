import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { LanguageService } from '../../../../core/i18n/language.service';

@Component({
  selector: 'app-hw-cta-banner',
  imports: [RouterLink],
  templateUrl:"./hw-cta-banner.component.html",
  styleUrl:"./hw-cta-banner.component.css",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwCtaBannerComponent {
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(LanguageService);
}
