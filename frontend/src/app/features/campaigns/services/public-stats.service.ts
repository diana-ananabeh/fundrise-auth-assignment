import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { PublicStatsResponse } from '../../../core/models/public-stats.models';

/**
 * Public platform statistics (POLISH-02).
 * GET /api/stats/public — AllowAnonymous, cached ~30s on the API.
 */
@Injectable({ providedIn: 'root' })
export class PublicStatsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/stats/public`;

  /** Platform totals for the home page (not limited to one list page). */
  getPublicStats(): Observable<PublicStatsResponse> {
    return this.http.get<PublicStatsResponse>(this.url);
  }
}
