import { HttpClient, HttpContext, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import type {
  CapturePaymentResponse,
  CreatePledgeRequest,
  CreatePledgeResponse,
  MyPledgeResponse,
} from '../../../core/models/pledge.models';
import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

@Injectable({ providedIn: 'root' })
export class PledgesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/pledges`;

  createPledge(request: CreatePledgeRequest): Observable<CreatePledgeResponse> {
    return this.http.post<CreatePledgeResponse>(this.apiUrl, request, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  capturePayment(orderId: string): Observable<CapturePaymentResponse> {
    return this.http.post<CapturePaymentResponse>(
      `${environment.apiUrl}/payments/${encodeURIComponent(orderId)}/capture`,
      {},
      {
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      },
    );
  }

  getMyPledges(): Observable<MyPledgeResponse[]> {
    return this.http.get<MyPledgeResponse[]>(`${this.apiUrl}/my`, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  downloadReceipt(pledgeId: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.apiUrl}/${pledgeId}/receipt`, {
      responseType: 'blob',
      observe: 'response',
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }
}
