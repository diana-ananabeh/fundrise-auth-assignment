import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  AdminUserResponse,
  AssignRoleRequest,
} from '../../../core/models/admin.models';
import type { PagedResult } from '../../../core/models/paged-result';
import type { Role } from '../../../core/models/role';

@Injectable({ providedIn: 'root' })
export class AdminUsersService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/admin/users`;

  getUsers(
    search = '',
    page = 1,
    pageSize = 10
  ): Observable<PagedResult<AdminUserResponse>> {
    let params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    const searchTerm = search.trim();

    if (searchTerm) {
      params = params.set('search', searchTerm);
    }

    return this.http.get<PagedResult<AdminUserResponse>>(
      this.apiUrl,
      {
        params,
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      }
    );
  }

  assignRole(
    id: number,
    role: Role
  ): Observable<AdminUserResponse> {
    const body: AssignRoleRequest = { role };

    return this.http.put<AdminUserResponse>(
      `${this.apiUrl}/${id}/role`,
      body,
      {
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      }
    );
  }

  deactivateUser(id: number): Observable<AdminUserResponse> {
    return this.http.patch<AdminUserResponse>(
      `${this.apiUrl}/${id}/deactivate`,
      null,
      {
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      }
    );
  }
}
