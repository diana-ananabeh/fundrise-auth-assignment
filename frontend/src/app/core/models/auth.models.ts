import type { Role } from './role';

/** FundRise.Core.DTOs.Auth.LoginRequest */
export interface LoginRequest {
  email: string;
  password: string;
}

/** FundRise.Core.DTOs.Auth.LoginResponse */
export interface LoginResponse {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  token: string;
  expiresAt: string; // ISO DateTime
}

/** FundRise.Core.DTOs.Auth.RegisterRequest */
export interface RegisterRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  role?: 'Backer' | 'CampaignOwner';
}

/** FundRise.Core.DTOs.Auth.RegisterResponse */
export interface RegisterResponse {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: Role;
  createdAt: string; // ISO DateTime
}

/**
 * FundRise.Core.DTOs.Auth.OwnerUpgradeResponse
 * (request-owner endpoint response)
 */
export interface OwnerUpgradeResponse {
  id: number;
  role: Role;
  ownerRoleGrantedAt: string; // ISO DateTime
  token: string;
  expiresAt: string; // ISO DateTime
}
