import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi
} from 'vitest';

import { AuthService } from './auth.service';

import type {
  LoginResponse,
  OwnerUpgradeResponse
} from '../models/auth.models';

import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  const storageKey = 'fundrise_session';

  let httpMock: HttpTestingController;

  function createSession(
    overrides: Partial<LoginResponse> = {}
  ): LoginResponse {
    return {
      id: 1,
      fullName: 'Test User',
      email: 'test@example.com',
      role: 'Backer',
      token: 'test-jwt-token',
      expiresAt: new Date(
        Date.now() + 60000
      ).toISOString(),
      ...overrides
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();

    localStorage.removeItem(storageKey);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();

    TestBed.resetTestingModule();

    localStorage.removeItem(storageKey);

    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('should start without a session', () => {
    const service = TestBed.inject(AuthService);

    expect(service.session()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(service.role()).toBeNull();
    expect(service.token()).toBeNull();
    expect(service.userName()).toBe('');
  });

  it('should login through the API and save the session', () => {
    const service = TestBed.inject(AuthService);

    const credentials = {
      email: 'test@example.com',
      password: 'TestPassword123!'
    };

    const response = createSession();

    service.login(credentials).subscribe(result => {
      expect(result).toEqual(response);
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/auth/login`
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(credentials);

    request.flush(response);

    expect(service.isLoggedIn()).toBe(true);
    expect(service.session()).toEqual(response);
    expect(service.role()).toBe('Backer');
    expect(service.token()).toBe(response.token);
    expect(service.userName()).toBe(response.fullName);

    const stored = JSON.parse(
      localStorage.getItem(storageKey)!
    );

    expect(stored).toEqual(response);
    expect(stored.password).toBeUndefined();
  });

  it('should restore a valid stored session', () => {
    const response = createSession();

    localStorage.setItem(
      storageKey,
      JSON.stringify(response)
    );

    const service = TestBed.inject(AuthService);

    expect(service.isLoggedIn()).toBe(true);
    expect(service.session()).toEqual(response);
  });

  it('should reject an expired stored session', () => {
    const response = createSession({
      expiresAt: new Date(
        Date.now() - 1000
      ).toISOString()
    });

    localStorage.setItem(
      storageKey,
      JSON.stringify(response)
    );

    const service = TestBed.inject(AuthService);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should handle malformed stored JSON', () => {
    localStorage.setItem(
      storageKey,
      'invalid-json'
    );

    const service = TestBed.inject(AuthService);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should reject an invalid stored role', () => {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        ...createSession(),
        role: 'InvalidRole'
      })
    );

    const service = TestBed.inject(AuthService);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.role()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should support all valid roles', () => {
    const service = TestBed.inject(AuthService);

    const roles = [
      'Admin',
      'CampaignOwner',
      'Backer'
    ] as const;

    for (const role of roles) {
      service.saveSession(createSession({ role }));

      expect(service.isLoggedIn()).toBe(true);
      expect(service.role()).toBe(role);
      expect(service.getRole()).toBe(role);
    }
  });

  it('should clear the session on logout', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());

    service.logout();

    expect(service.session()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(service.role()).toBeNull();
    expect(service.token()).toBeNull();
    expect(service.userName()).toBe('');
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should automatically logout when the session expires', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(
      createSession({
        expiresAt: new Date(
          Date.now() + 5000
        ).toISOString()
      })
    );

    expect(service.isLoggedIn()).toBe(true);

    vi.advanceTimersByTime(5000);

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
    expect(service.token()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should detect expiry when the window regains focus', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(createSession());

    expect(service.isLoggedIn()).toBe(true);

    vi.setSystemTime(Date.now() + 120000);

    window.dispatchEvent(new Event('focus'));

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
  });

  it('should preserve user details after owner upgrade', () => {
    const service = TestBed.inject(AuthService);

    const original = createSession();

    service.saveSession(original);

    const upgrade: OwnerUpgradeResponse = {
      id: original.id,
      role: 'CampaignOwner',
      ownerRoleGrantedAt: new Date().toISOString(),
      token: 'new-owner-token',
      expiresAt: new Date(
        Date.now() + 120000
      ).toISOString()
    };

    service.saveSession(upgrade);

    expect(service.role()).toBe('CampaignOwner');
    expect(service.token()).toBe(upgrade.token);
    expect(service.session()?.fullName).toBe(
      original.fullName
    );
    expect(service.session()?.email).toBe(
      original.email
    );
    expect(service.session()?.expiresAt).toBe(
      upgrade.expiresAt
    );

    expect(
      JSON.parse(localStorage.getItem(storageKey)!)
    ).toEqual(service.session());
  });

  it('should ignore an owner upgrade for another user', () => {
    const service = TestBed.inject(AuthService);

    const original = createSession();

    service.saveSession(original);

    service.saveSession({
      id: 999,
      role: 'CampaignOwner',
      ownerRoleGrantedAt: new Date().toISOString(),
      token: 'another-user-token',
      expiresAt: new Date(
        Date.now() + 120000
      ).toISOString()
    });

    expect(service.session()).toEqual(original);
    expect(service.role()).toBe('Backer');
  });

  it('should cancel the previous expiry timer after renewal', () => {
    const service = TestBed.inject(AuthService);

    service.saveSession(
      createSession({
        expiresAt: new Date(
          Date.now() + 5000
        ).toISOString()
      })
    );

    service.saveSession(
      createSession({
        expiresAt: new Date(
          Date.now() + 20000
        ).toISOString()
      })
    );

    vi.advanceTimersByTime(5000);

    expect(service.isLoggedIn()).toBe(true);

    vi.advanceTimersByTime(15000);

    expect(service.isLoggedIn()).toBe(false);
  });

  it('should not create a session after failed login', () => {
    const service = TestBed.inject(AuthService);

    service.login({
      email: 'test@example.com',
      password: 'wrong-password'
    }).subscribe({
      next: () => {
        throw new Error('Expected login to fail');
      },
      error: error => {
        expect(error.status).toBe(401);
      }
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/auth/login`
    );

    request.flush(
      { detail: 'Invalid email or password.' },
      {
        status: 401,
        statusText: 'Unauthorized'
      }
    );

    expect(service.isLoggedIn()).toBe(false);
    expect(service.session()).toBeNull();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('should store only expected session fields', () => {
    const service = TestBed.inject(AuthService);

    const response = {
      ...createSession(),
      password: 'should-not-be-stored',
      extraField: 'unexpected'
    };

    service.saveSession(response);

    const stored = JSON.parse(
      localStorage.getItem(storageKey)!
    );

    expect(stored.password).toBeUndefined();
    expect(stored.extraField).toBeUndefined();
  });
});