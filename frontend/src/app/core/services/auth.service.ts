import { Injectable, computed, signal } from '@angular/core';

export type Role = 'Admin' | 'CampaignOwner' | 'Backer';

export interface LoginSession {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  token: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly session = signal<LoginSession | null>(null);
  readonly role = computed<Role | null>(() => this.session()?.role ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly userName = computed(() => this.session()?.fullName ?? '');

  getRole(): Role | null {
    return this.role();
  }

  loginAs(role: Role | 'Visitor'): void {
    if (role === 'Visitor') {
      this.logout();
      return;
    }

    this.session.set({
      id: 1,
      fullName:
        role === 'Backer' ? 'Backer User' :
        role === 'CampaignOwner' ? 'Campaign Owner' :
        'Admin User',
      email: `${role.toLowerCase()}@fundrise.local`,
      role,
      token: 'fake-jwt-token'
    });
  }

  logout(): void {
    this.session.set(null);
  }
}
