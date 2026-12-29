import type { Role } from './role';

/** FundRise.Core.DTOs.Profile.ProfileResponse */
export interface ProfileResponse {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  photoUrl: string | null;
  role: Role;
  createdAt: string; // ISO DateTime
}

/** FundRise.Core.DTOs.Profile.UpdateProfileRequest */
export interface UpdateProfileRequest {
  fullName: string;
  phoneNumber: string;
}
