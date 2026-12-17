import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

export interface TriggerJobResponse {
  jobId: string;
  message: string;
}

export type AdminJobId =
  | 'close-ended-campaigns'
  | 'ending-soon'
  | 'cleanup-pending-pledges';

@Injectable({ providedIn: 'root' })
export class AdminJobsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/admin/jobs`;

  trigger(jobId: AdminJobId): Observable<TriggerJobResponse> {
    return this.http.post<TriggerJobResponse>(
      `${this.apiUrl}/${jobId}/trigger`,
      null,
      {
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      },
    );
  }
}
