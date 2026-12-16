import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { parseBlobProblemDetails, parseProblemDetails } from '../errors';
import { ToastService } from '../toast/toast.service';

let isRedirecting401 = false;

function shouldSkip401Redirect(req: HttpRequest<unknown>): boolean {
  const url = req.url;
  if (url.endsWith('/auth/login') || url.endsWith('/auth/register')) return true;
  if (req.method === 'GET' && /\/campaigns\/\d+\/details\/?$/.test(url)) return true;
  return false;
}

/**
 * Campaign details page renders its own inline states for 401 / 403 / 404.
 * Suppress the global error toast so users do not see duplicate feedback.
 */
function shouldSkipErrorToast(req: HttpRequest<unknown>, status: number): boolean {
  if (req.method !== 'GET') return false;
  if (!/\/campaigns\/\d+\/details\/?$/.test(req.url)) return false;
  return status === 401 || status === 403 || status === 404;
}

function isApiRequest(url: string): boolean {
  try {
    const apiBase = new URL(environment.apiUrl, window.location.origin);
    const target = new URL(url, window.location.origin);
    return (
      target.origin === apiBase.origin &&
      (target.pathname === apiBase.pathname || target.pathname.startsWith(`${apiBase.pathname}/`))
    );
  } catch {
    return url.startsWith(environment.apiUrl);
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  const apiCall = isApiRequest(req.url);
  const token = apiCall ? auth.token() : null;

  const clonedReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(clonedReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.error instanceof Blob) {
        return from(parseBlobProblemDetails(err)).pipe(
          switchMap((parsed) => {
            if (
              err.status !== 400 &&
              err.status !== 401 &&
              !shouldSkipErrorToast(req, err.status)
            ) {
              toast.showError(parsed.detail);
            }
            return throwError(() => err);
          })
        );
      }

      if (err.status === 401 && !shouldSkip401Redirect(req)) {
        auth.logout();
        if (!isRedirecting401 && !router.url.startsWith('/login')) {
          isRedirecting401 = true;
          router
            .navigate(['/login'], { queryParams: { returnUrl: router.url } })
            .finally(() => {
              isRedirecting401 = false;
            });
        }
      } else if (
        err.status !== 400 &&
        err.status !== 401 &&
        !shouldSkipErrorToast(req, err.status)
      ) {
        const parsed = parseProblemDetails(err);
        toast.showError(parsed.detail);
      }

      return throwError(() => err);
    })
  );
};
