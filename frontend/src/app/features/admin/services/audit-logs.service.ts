import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';
import type {
  AuditLogFilter,
  AuditLogResponse,
} from '../../../core/models/admin.models';
import type { PagedResult } from '../../../core/models/paged-result';

@Injectable({ providedIn: 'root' })
export class AuditLogsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/admin/audit-logs`;

  getAuditLogs(
    filter: AuditLogFilter = {},
  ): Observable<PagedResult<AuditLogResponse>> {
    let params = new HttpParams()
      .set('page', filter.page ?? 1)
      .set('pageSize', filter.pageSize ?? 20);

    if (filter.userId != null) {
      params = params.set('userId', filter.userId);
    }

    const action = filter.action?.trim();

    if (action) {
      params = params.set('action', action);
    }

    if (filter.from) {
      params = params.set('from', filter.from);
    }

    if (filter.to) {
      params = params.set('to', filter.to);
    }

    return this.http.get<PagedResult<AuditLogResponse>>(
      this.apiUrl,
      {
        params,
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      },
    );
  }
}
