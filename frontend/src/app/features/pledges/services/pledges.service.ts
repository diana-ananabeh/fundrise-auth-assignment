import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { MyPledgeResponse } from '../../../core/models/pledge.models';

@Injectable({
  providedIn: 'root',
})
export class PledgesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/pledges`;

  getMyPledges(): Observable<MyPledgeResponse[]> {
    return this.http.get<MyPledgeResponse[]>(`${this.apiUrl}/my`);
  }

  downloadReceipt(pledgeId: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.apiUrl}/${pledgeId}/receipt`, {
      responseType: 'blob',
      observe: 'response',
    });
  }
}