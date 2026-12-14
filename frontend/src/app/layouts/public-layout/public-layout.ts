import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject
} from '@angular/core';

import {
  Router,
  RouterLink,
  RouterOutlet,
  NavigationEnd
} from '@angular/router';

import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';

import { PublicHeaderComponent } from './public-header/public-header.component';
import { PublicFooterComponent } from './public-footer/public-footer.component';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    PublicHeaderComponent,
    PublicFooterComponent
  ],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayout {
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter(
        (event): event is NavigationEnd =>
          event instanceof NavigationEnd
      ),
      map(event => event.urlAfterRedirects)
    ),
    {
      initialValue: this.router.url
    }
  );

  protected readonly showTemplateDemo = computed(() => {
    const path = this.currentUrl().split(/[?#]/)[0];

    return path === '/campaigns' ||
      path === '/campaigns/';
  });

  /** Sample campaign data for the FE-02 test card */
  protected readonly raised = 23400;
  protected readonly goal = 30000;
  protected readonly progress = Math.round(
    (this.raised / this.goal) * 100
  );
}
