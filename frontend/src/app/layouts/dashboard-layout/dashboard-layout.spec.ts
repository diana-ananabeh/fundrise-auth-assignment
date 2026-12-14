import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import type { Role } from '../../core/models/role';

import { DashboardLayout } from './dashboard-layout';

describe('DashboardLayout', () => {
  let fixture: ComponentFixture<DashboardLayout>;

  const role = signal<Role | null>(null);

  const authMock = {
    role: role.asReadonly(),
    session: () => null,
    userName: () => '',
    isLoggedIn: () => role() !== null,
  };

  beforeEach(async () => {
    role.set(null);

    await TestBed.configureTestingModule({
      imports: [DashboardLayout],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: authMock,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardLayout);

    await fixture.whenStable();
  });

  it('should display the admin dashboard title', async () => {
    role.set('Admin');

    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.pageheader-title').textContent)
      .toContain('Admin Dashboard');
  });

  it('should display the campaign owner dashboard title', async () => {
    role.set('CampaignOwner');

    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.pageheader-title').textContent)
      .toContain('Campaign Owner Dashboard');
  });

  it('should display the default dashboard title without a role', () => {
    expect(fixture.nativeElement.querySelector('.pageheader-title').textContent)
      .toContain('FundRise Dashboard');
  });
});