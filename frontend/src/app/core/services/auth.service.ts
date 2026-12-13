import {
  Injectable,
  computed,
  inject,
  signal,
  DestroyRef
} from '@angular/core';

import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';

import type {
  LoginRequest,
  LoginResponse,
  OwnerUpgradeResponse
} from '../models/auth.models';

import type { Role } from '../models/role';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  private readonly storageKey = 'fundrise_session';

  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly sessionState = signal<LoginResponse | null>(null);

  readonly session = this.sessionState.asReadonly();

  readonly isLoggedIn = computed(() => {
    const session = this.session();

    return session !== null &&
      Date.parse(session.expiresAt) > Date.now();
  });

  readonly role = computed<Role | null>(() =>
    this.isLoggedIn() ? this.session()?.role ?? null : null
  );

  readonly token = computed<string | null>(() =>
    this.isLoggedIn() ? this.session()?.token ?? null : null
  );

  readonly userName = computed(() =>
    this.isLoggedIn() ? this.session()?.fullName ?? '' : ''
  );

  constructor() {
    this.restoreSession();

    this.destroyRef.onDestroy(() => {
      this.clearExpiryTimer();
    });

    if (typeof window !== 'undefined') {
      const onFocus = () => this.checkExpiry();
      const onPageShow = () => this.checkExpiry();

      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          this.checkExpiry();
        }
      };

      window.addEventListener('focus', onFocus);
      window.addEventListener('pageshow', onPageShow);

      document.addEventListener(
        'visibilitychange',
        onVisibilityChange
      );

      this.destroyRef.onDestroy(() => {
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

  saveSession(
    response: LoginResponse | OwnerUpgradeResponse
  ): void {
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
      if (!current || current.id !== response.id) {
        return;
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
      return;
    }

    this.sessionState.set(updated);

    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(
          this.storageKey,
          JSON.stringify(updated)
        );
      }
    } catch {
      // Keep the session in memory if storage is unavailable.
    }

    this.scheduleExpiry();
  }

  logout(): void {
    this.clearExpiryTimer();
    this.sessionState.set(null);

    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(this.storageKey);
      }
    } catch {
      // Storage may be unavailable.
    }
  }

  checkExpiry(): void {
    const session = this.session();

    if (
      session &&
      Date.parse(session.expiresAt) <= Date.now()
    ) {
      this.logout();
    }
  }

  private restoreSession(): void {
    try {
      if (typeof window === 'undefined') {
        return;
      }

      const stored = window.localStorage.getItem(
        this.storageKey
      );

      if (!stored) {
        return;
      }

      const parsed: unknown = JSON.parse(stored);

      if (!this.isValidSession(parsed)) {
        this.logout();
        return;
      }

      this.saveSession(parsed);
    } catch {
      this.logout();
    }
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