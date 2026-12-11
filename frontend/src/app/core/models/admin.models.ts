import type { Role } from './role';

/** FundRise.Core.DTOs.Users.AdminUserResponse */
export interface AdminUserResponse {
  id: number;
  fullName: string;
  email: string;
  phoneNumber: string;
  photoUrl: string | null;
  role: Role;
  isActive: boolean;
  ownerRoleGrantedAt: string | null; // ISO DateTime
  createdAt: string; // ISO DateTime
}

/** FundRise.Core.DTOs.Users.AssignRoleRequest */
export interface AssignRoleRequest {
  role: Role | string;
}

/**
 * FundRise.Core.DTOs.Audit.AuditLogDto
 * (AuditLogResponse in FE-08 naming)
 */
export interface AuditLogResponse {
  id: number;
  userId: number | null;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: number | null;
  details: string | null;
  createdAt: string; // ISO DateTime
}

/** FundRise.Core.DTOs.Audit.AuditLogFilterDto (query filters) */
export interface AuditLogFilter {
  userId?: number | null;
  action?: string | null;
  from?: string | null; // ISO DateTime
  to?: string | null;
  page?: number;
  pageSize?: number;
}
