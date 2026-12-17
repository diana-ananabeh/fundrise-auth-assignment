import {
  Injectable,
  inject,
  signal,
  DestroyRef
} from '@angular/core';

import {
  HttpClient,
  HttpContext
} from '@angular/common/http';

import {
  defer,
  Observable,
  Subject,
  tap
} from 'rxjs';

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

/**
 * An owner upgrade could not be safely applied
 * to the active session.
 */
export class OwnerUpgradeSessionError extends Error {

  constructor(message: string) {
    super(message);
    this.name = 'OwnerUpgradeSessionError';
  }

}

@Injectable({ providedIn: 'root' })
export class AuthService {

  private readonly http = inject(HttpClient);

  private readonly destroyRef = inject(DestroyRef);

  private readonly storageKey = 'fundrise_session';

  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly sessionState =
    signal<LoginResponse | null>(null);

  /**
   * Wall-clock snapshot. It is refreshed by checkExpiry(),
   * the expiry timer and every saved session.
   */
  private readonly now = signal(Date.now());

  private readonly expiredSubject = new Subject<void>();

  readonly session = this.sessionState.asReadonly();

  /**
   * Emits once when an active session expires.
   * Does not emit for manual logout or expired storage
   * discovered during startup.
   */
  readonly sessionExpired: Observable<void> =
    this.expiredSubject.asObservable();

  /**
   * Reading Date.now() on each call prevents stale
   * authentication results after expiry.
   */
  isLoggedIn(): boolean {

    const session = this.session();

    if (session === null) {
      return false;
    }

    const current = Math.max(
      this.now(),
      Date.now()
    );

    return Date.parse(session.expiresAt) > current;
  }

  role(): Role | null {

    return this.isLoggedIn()
      ? this.session()?.role ?? null
      : null;
  }

  token(): string | null {

    return this.isLoggedIn()
      ? this.session()?.token ?? null
      : null;
  }

  userName(): string {

    return this.isLoggedIn()
      ? this.session()?.fullName ?? ''
      : '';
  }

  constructor() {

    this.restoreSession();

    this.destroyRef.onDestroy(() => {

      this.clearExpiryTimer();

      this.expiredSubject.complete();

    });

    if (typeof window !== 'undefined') {

      // Synchronize authentication changes across tabs.
      const onStorage = (event: StorageEvent) => {

        if (
          event.key === null ||
          event.key === this.storageKey
        ) {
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

      window.addEventListener(
        'storage',
        onStorage
      );

      window.addEventListener(
        'focus',
        onFocus
      );

      window.addEventListener(
        'pageshow',
        onPageShow
      );

      document.addEventListener(
        'visibilitychange',
        onVisibilityChange
      );

      this.destroyRef.onDestroy(() => {

        window.removeEventListener(
          'storage',
          onStorage
        );

        window.removeEventListener(
          'focus',
          onFocus
        );

        window.removeEventListener(
          'pageshow',
          onPageShow
        );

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

  // ==========================================
  // Login
  // ==========================================

  login(
    request: LoginRequest
  ): Observable<LoginResponse> {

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

  // ==========================================
  // Registration
  // ==========================================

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

  // ==========================================
  // Request Campaign Owner role
  // ==========================================

  /**
   * Requests the Owner role and applies the new
   * credentials before emitting success.
   *
   * Capture the active session at subscription time.
   */
  requestOwner(): Observable<OwnerUpgradeResponse> {

    return defer(() => {

      this.checkExpiry();

      const current = this.session();

      if (!current || this.role() !== 'Backer') {

        throw new OwnerUpgradeSessionError(
          'Only a signed-in Backer can request the Campaign Owner role.',
        );

      }

      return this.http.post<OwnerUpgradeResponse>(
        `${environment.apiUrl}/auth/request-owner`,
        null,
        {
          context: new HttpContext().set(
            SKIP_ERROR_TOAST,
            true
          ),
        },
      ).pipe(

        tap(response => {

          // Never apply a delayed response to
          // a different or expired session.

          this.checkExpiry();

          if (
            this.token() !== current.token ||
            this.session()?.id !== current.id ||
            this.role() !== 'Backer'
          ) {

            throw new OwnerUpgradeSessionError(
              'Your session changed. Please sign in again to check your account role.',
            );

          }

          // Validate the expected user and role.

          if (
            !response ||
            response.id !== current.id ||
            response.role !== 'CampaignOwner'
          ) {

            throw new OwnerUpgradeSessionError(
              'The server did not return a valid Owner session. Please sign in again to check your account role.',
            );

          }

          // Pass only upgrade fields so unexpected
          // identity fields cannot turn this response
          // into a full login.
          //
          // saveSession validates the merged token,
          // expiry and identity.

          if (!this.saveSession({

            id: response.id,

            role: response.role,

            ownerRoleGrantedAt:
              response.ownerRoleGrantedAt,

            token: response.token,

            expiresAt: response.expiresAt,

          })) {

            throw new OwnerUpgradeSessionError(
              'Unable to update your session. Please sign in again to check your account role.',
            );

          }

        }),

      );

    });

  }

  // ==========================================
  // Save authentication session
  // ==========================================

  /**
   * Saves a complete login response or merges an
   * OwnerUpgradeResponse into the active session.
   */
  saveSession(
    response: LoginResponse | OwnerUpgradeResponse
  ): boolean {

    this.checkExpiry();

    const current = this.session();

    let updated: LoginResponse;

    const isLoginResponse =
      'fullName' in response &&
      'email' in response;

    // Full login response.

    if (isLoginResponse) {

      updated = {

        id: response.id,

        fullName: response.fullName,

        email: response.email,

        role: response.role,

        token: response.token,

        expiresAt: response.expiresAt

      };

    } else {

      // Owner upgrade response.
      // Preserve existing user identity information.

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

      // A malformed upgrade must not destroy
      // a valid existing session.

      if (isLoginResponse) {
        this.logout();
      }

      return false;

    }

    this.applySession(updated, true);

    return true;
  }

  // ==========================================
  // FR-05: Profile session synchronization
  // ==========================================

  /**
   * Synchronizes the saved profile name without
   * changing credentials, role, identity or expiry.
   */
  updateProfileName(
    userId: number,
    fullName: string
  ): boolean {

    this.checkExpiry();

    const current = this.session();

    // Reject missing sessions, different users
    // and invalid names.

    if (
      !current ||
      current.id !== userId ||
      typeof fullName !== 'string' ||
      !fullName.trim()
    ) {

      return false;

    }

    // Avoid unnecessary session and storage updates.

    if (current.fullName !== fullName) {

      const updated: LoginResponse = {

        ...current,

        fullName

      };

      this.applySession(updated, true);

    }

    return true;
  }

  // ==========================================
  // Logout and session expiry
  // ==========================================

  logout(): void {

    this.clearLocalSession();

    try {

      if (typeof window !== 'undefined') {

        window.localStorage.removeItem(
          this.storageKey
        );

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

  /**
   * Updates in-memory session state.
   * Writes to local storage when persist is true.
   */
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

        // Keep the in-memory session when
        // local storage is unavailable.

      }

    }

    this.scheduleExpiry();

  }

  /**
   * Clears the in-memory session and expiry timer.
   */
  private clearLocalSession(): void {

    this.clearExpiryTimer();

    this.sessionState.set(null);

  }

  /**
   * Restores authentication state from local storage.
   */
  private restoreSession(): void {

    try {

      if (typeof window === 'undefined') {

        return;

      }

      const stored =
        window.localStorage.getItem(
          this.storageKey
        );

      if (!stored) {

        this.clearLocalSession();

        return;

      }

      const parsed: unknown =
        JSON.parse(stored);

      if (!this.isValidSession(parsed)) {

        this.logout();

        return;

      }

      const current = this.session();

      if (
        current &&
        this.isSameSession(current, parsed)
      ) {

        return;

      }

      this.applySession(parsed, false);

    } catch {

      this.logout();

    }

  }

  // Check whether two sessions contain the same values.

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

  // Validate authentication session structure.

  private isValidSession(
    value: unknown
  ): value is LoginResponse {

    if (
      !value ||
      typeof value !== 'object'
    ) {

      return false;

    }

    const session =
      value as Partial<LoginResponse>;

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

      Number.isFinite(
        Date.parse(session.expiresAt)
      ) &&

      Date.parse(session.expiresAt) > Date.now() &&

      (
        session.role === 'Admin' ||
        session.role === 'CampaignOwner' ||
        session.role === 'Backer'
      )

    );

  }

  // Schedule automatic session expiry.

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

  // Cancel the existing expiry timer.

  private clearExpiryTimer(): void {

    if (this.expiryTimer !== null) {

      clearTimeout(this.expiryTimer);

      this.expiryTimer = null;

    }

  }

}