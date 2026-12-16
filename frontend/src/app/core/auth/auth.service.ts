import {
  Injectable,
  inject,
  signal,
  DestroyRef
} from '@angular/core';

import {HttpClient, HttpContext,} from '@angular/common/http';
import { Observable, Subject, tap } from 'rxjs';

import { environment } from '../../../environments/environment';

import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  OwnerUpgradeResponse,
} from '../models/auth.models';
import type { Role } from '../models/role';
import { SKIP_ERROR_TOAST } from '../http/context-tokens';
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  private readonly storageKey = 'fundrise_session';

  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly sessionState = signal<LoginResponse | null>(null);

  /**
   * Wall-clock snapshot. It is refreshed by checkExpiry(), the expiry timer and
   * every saved session, so templates and effects that read isLoggedIn() re-run
   * when the clock is re-checked (focus, tab restore, timer, storage sync).
   */
  private readonly now = signal(Date.now());

  private readonly expiredSubject = new Subject<void>();

  readonly session = this.sessionState.asReadonly();

  /**
   * Emits once each time an ACTIVE session is found expired (timer, focus,
   * page restore or any checkExpiry() call). It does not emit for a manual
   * logout, for an expired session found in storage at startup, or when another
   * tab ends the session.
   *
   * FE-06 / FE-07 usage:
   *   auth.sessionExpired.pipe(takeUntilDestroyed()).subscribe(() =>
   *     router.navigate(['/login'], { queryParams: { returnUrl: router.url } }));
   */
  readonly sessionExpired: Observable<void> = this.expiredSubject.asObservable();

  /**
   * isLoggedIn(), role(), token() and userName() are plain methods on purpose,
   * not computed(): a computed() caches its value and Date.now() is not a
   * dependency, so it would keep returning true after expiresAt passed (laptop
   * sleep, throttled timers) until something else changed the session.
   * Reading Date.now() on every call keeps guards and interceptors correct;
   * reading this.now() keeps signal consumers (templates, effects) reactive.
   */
  isLoggedIn(): boolean {
    const session = this.session();

    if (session === null) {
      return false;
    }

    const current = Math.max(this.now(), Date.now());

    return Date.parse(session.expiresAt) > current;
  }

  role(): Role | null {
    return this.isLoggedIn() ? this.session()?.role ?? null : null;
  }

  token(): string | null {
    return this.isLoggedIn() ? this.session()?.token ?? null : null;
  }

  userName(): string {
    return this.isLoggedIn() ? this.session()?.fullName ?? '' : '';
  }

  constructor() {
    this.restoreSession();

    this.destroyRef.onDestroy(() => {
      this.clearExpiryTimer();
      this.expiredSubject.complete();
    });

    if (typeof window !== 'undefined') {
      // Another tab logged in, logged out or upgraded the role: follow it.
      // Browsers only fire this event in the OTHER tabs, so re-reading the
      // storage here can never loop.
      const onStorage = (event: StorageEvent) => {
        if (event.key === null || event.key === this.storageKey) {
          this.restoreSession();
        }
      };

      const onFocus = () => this.checkExpiry();
      const onPageShow = () => this.checkExpiry();

      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          this.checkExpiry();
        }
      };

      window.addEventListener('storage', onStorage);
      window.addEventListener('focus', onFocus);
      window.addEventListener('pageshow', onPageShow);

      document.addEventListener(
        'visibilitychange',
        onVisibilityChange
      );

      this.destroyRef.onDestroy(() => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('focus', onFocus);
        window.removeEventListener('pageshow', onPageShow);

        document.removeEventListener(
          'visibilitychange',
          onVisibilityChange
        );
      });
    }
  }

  getRole(): Role | null {
    this.checkExpiry();
    return this.role();
  }

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(
        `${environment.apiUrl}/auth/login`,
        request
      )
      .pipe(
        tap(response => {
          this.saveSession(response);
        })
      );
  }
   register(
  request: RegisterRequest
): Observable<RegisterResponse> {
  return this.http.post<RegisterResponse>(
    `${environment.apiUrl}/auth/register`,
    request,
    {
      context: new HttpContext().set(
        SKIP_ERROR_TOAST,
        true
      ),
    }
  );
}
  /**
   * Saves a full login response, or merges an owner-upgrade response into the
   * current session. Returns true when the session was saved, false when the
   * response was ignored (the reason is logged without any token).
   */
  saveSession(
    response: LoginResponse | OwnerUpgradeResponse
  ): boolean {
    this.checkExpiry();

    const current = this.session();

    let updated: LoginResponse;

    if ('fullName' in response && 'email' in response) {
      updated = {
        id: response.id,
        fullName: response.fullName,
        email: response.email,
        role: response.role,
        token: response.token,
        expiresAt: response.expiresAt
      };
    } else {
      // Owner upgrade: only id, role, token and expiresAt are replaced;
      // fullName and email always stay as they are in the current session.
      if (!current) {
        console.warn(
          '[AuthService] Ignored owner upgrade: there is no active session.'
        );
        return false;
      }

      if (current.id !== response.id) {
        console.warn(
          `[AuthService] Ignored owner upgrade: response id ${response.id} ` +
          `does not match the current session id ${current.id}.`
        );
        return false;
      }

      updated = {
        id: current.id,
        fullName: current.fullName,
        email: current.email,
        role: response.role,
        token: response.token,
        expiresAt: response.expiresAt
      };
    }

    if (!this.isValidSession(updated)) {
      this.logout();
      return false;
    }

    this.applySession(updated, true);

    return true;
  }

  logout(): void {
    this.clearLocalSession();

    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(this.storageKey);
      }
    } catch {
      // Storage may be unavailable.
    }
  }

  checkExpiry(): void {
    this.now.set(Date.now());

    const session = this.session();

    if (
      session &&
      Date.parse(session.expiresAt) <= Date.now()
    ) {
      this.logout();
      this.expiredSubject.next();
    }
  }

  /** Sets the in-memory session; writes storage only when `persist` is true. */
  private applySession(
    session: LoginResponse,
    persist: boolean
  ): void {
    this.sessionState.set(session);
    this.now.set(Date.now());

    if (persist) {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(
            this.storageKey,
            JSON.stringify(session)
          );
        }
      } catch {
        // Keep the session in memory if storage is unavailable.
      }
    }

    this.scheduleExpiry();
  }

  /** Clears the in-memory session and the timer, but leaves storage alone. */
  private clearLocalSession(): void {
    this.clearExpiryTimer();
    this.sessionState.set(null);
  }

  /**
   * Makes this tab match what is in storage. Used at startup and when another
   * tab changes the stored session (storage event).
   */
  private restoreSession(): void {
    try {
      if (typeof window === 'undefined') {
        return;
      }

      const stored = window.localStorage.getItem(
        this.storageKey
      );

      if (!stored) {
        // Nothing stored: either a fresh start or another tab logged out.
        this.clearLocalSession();
        return;
      }

      const parsed: unknown = JSON.parse(stored);

      if (!this.isValidSession(parsed)) {
        this.logout();
        return;
      }

      const current = this.session();

      if (current && this.isSameSession(current, parsed)) {
        return;
      }

      this.applySession(parsed, false);
    } catch {
      this.logout();
    }
  }

  private isSameSession(
    a: LoginResponse,
    b: LoginResponse
  ): boolean {
    return (
      a.id === b.id &&
      a.fullName === b.fullName &&
      a.email === b.email &&
      a.role === b.role &&
      a.token === b.token &&
      a.expiresAt === b.expiresAt
    );
  }

  private isValidSession(
    value: unknown
  ): value is LoginResponse {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const session = value as Partial<LoginResponse>;

    return (
      typeof session.id === 'number' &&
      Number.isInteger(session.id) &&
      session.id > 0 &&

      typeof session.fullName === 'string' &&
      session.fullName.trim().length > 0 &&

      typeof session.email === 'string' &&
      session.email.trim().length > 0 &&

      typeof session.token === 'string' &&
      session.token.trim().length > 0 &&

      typeof session.expiresAt === 'string' &&
      Number.isFinite(Date.parse(session.expiresAt)) &&
      Date.parse(session.expiresAt) > Date.now() &&

      (
        session.role === 'Admin' ||
        session.role === 'CampaignOwner' ||
        session.role === 'Backer'
      )
    );
  }

  private scheduleExpiry(): void {
    this.clearExpiryTimer();

    const session = this.session();

    if (!session) {
      return;
    }

    const remaining =
      Date.parse(session.expiresAt) - Date.now();

    if (remaining <= 0) {
      this.logout();
      return;
    }

    this.expiryTimer = setTimeout(() => {
      this.expiryTimer = null;
      this.now.set(Date.now());
      this.checkExpiry();

      if (this.session()) {
        this.scheduleExpiry();
      }
    }, Math.min(remaining, 2147483647));
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }
}