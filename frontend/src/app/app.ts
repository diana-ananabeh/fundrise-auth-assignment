import { Component, effect, inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterOutlet
} from '@angular/router';

import { AuthService } from './core/auth/auth.service';
import { authGuard } from './core/guards/auth.guard';
import { ToastContainerComponent } from './core/toast/toast-container.component';

@Component({
  imports: [RouterOutlet, ToastContainerComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      if (this.auth.isLoggedIn()) {
        return;
      }

      if (this.router.currentNavigation()) {
        return;
      }

      const currentRoute =
        this.router.routerState.snapshot.root;

      if (this.isProtectedRoute(currentRoute)) {
        void this.router.navigate(['/login'], {
          queryParams: {
            returnUrl: this.router.url
          },
          replaceUrl: true
        });
      }
    });
  }

  private isProtectedRoute(
    route: ActivatedRouteSnapshot
  ): boolean {
    const config = route.routeConfig;

    if (
      config?.canActivate?.includes(authGuard) ||
      config?.canActivateChild?.includes(authGuard)
    ) {
      return true;
    }

    return route.children.some(child =>
      this.isProtectedRoute(child)
    );
  }
}