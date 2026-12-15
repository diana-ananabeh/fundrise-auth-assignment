import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';

import type {
  CreatePledgeRequest,
  CreatePledgeResponse,
} from '../../../core/models/pledge.models';

@Injectable({
  providedIn: 'root',
})
export class PledgesService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/pledges`;

  createPledge(
    request: CreatePledgeRequest
  ): Observable<CreatePledgeResponse> {
    return this.http.post<CreatePledgeResponse>(
      this.apiUrl,
      request
    );
  }
}