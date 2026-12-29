import {
  HttpClient,
  HttpContext,
  HttpParams,
  HttpResponse,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

export type ReportFormat = 'excel' | 'pdf';

export interface FinancialReportRequest {
  startDate: string;
  endDate: string;
}

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/reports/campaigns`;

  downloadReport(
    format: ReportFormat,
    request: FinancialReportRequest,
  ): Observable<HttpResponse<Blob>> {
    const params = new HttpParams()
      .set('startDate', request.startDate)
      .set('endDate', request.endDate);

    return this.http.get(`${this.apiUrl}/${format}`, {
      params,
      responseType: 'blob',
      observe: 'response',
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }
}
