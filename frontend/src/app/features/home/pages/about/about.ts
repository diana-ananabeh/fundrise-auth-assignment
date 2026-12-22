import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/i18n/language.service';
import { HwHowItWorksComponent } from '../../components/hw-how-it-works/hw-how-it-works.component';

@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [RouterLink, HwHowItWorksComponent],
  templateUrl: './about.html',
  styleUrl: './about.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPage {
  protected readonly i18n = inject(LanguageService);
}
