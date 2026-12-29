import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  NotificationResponse,
  UnreadCountResponse,
} from '../../../core/models/notification.models';
import { PagedResult } from '../../../core/models/paged-result';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/notifications`;

  readonly unreadCount = signal<number>(0);

  getNotifications(
    page = 1,
    pageSize = 10,
    unreadOnly = false,
  ): Observable<PagedResult<NotificationResponse>> {
    const params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize)
      .set('unreadOnly', unreadOnly);

    return this.http.get<PagedResult<NotificationResponse>>(this.baseUrl, { params });
  }

  getUnreadCount(): Observable<UnreadCountResponse> {
    return this.http
      .get<UnreadCountResponse>(`${this.baseUrl}/unread-count`)
      .pipe(tap((res) => this.unreadCount.set(res.unreadCount ?? 0)));
  }

  markAsRead(id: number): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/${id}/read`, {}).pipe(
      tap(() => {
        this.unreadCount.update((c) => Math.max(0, c - 1));
      }),
    );
  }

  markAllAsRead(): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/read-all`, {}).pipe(
      tap(() => {
        this.unreadCount.set(0);
      }),
    );
  }
}
