import { Injectable } from '@angular/core';

export type FakeRole = 'visitor' | 'backer' | 'owner' | 'admin';

@Injectable({ providedIn: 'root' })
export class AuthService {
  role: FakeRole = 'visitor';
  isAuthenticated = false;
  userName = '';

  getRole(): FakeRole {
    return this.role;
  }

  isLoggedIn(): boolean {
    return this.isAuthenticated && this.role !== 'visitor';
  }

  loginAs(role: FakeRole): void {
    this.role = role;
    this.isAuthenticated = role !== 'visitor';
    this.userName =
      role === 'backer' ? 'Backer User' :
      role === 'owner' ? 'Campaign Owner' :
      role === 'admin' ? 'Admin User' :
      '';
  }

  logout(): void {
    this.role = 'visitor';
    this.isAuthenticated = false;
    this.userName = '';
  }
}
