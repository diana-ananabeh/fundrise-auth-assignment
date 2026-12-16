import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpContext
} from '@angular/common/http';

import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';

import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

import type {
  ProfileResponse,
  UpdateProfileRequest
} from '../../../core/models/profile.models';

import type {
  OwnerUpgradeResponse
} from '../../../core/models/auth.models';

@Injectable({
  providedIn: 'root'
})
export class ProfileService {

  private readonly http = inject(HttpClient);

  private readonly profileUrl =
    `${environment.apiUrl}/profile`;

  // ==========================================
  // Get current user profile
  // ==========================================

  getProfile(): Observable<ProfileResponse> {
    return this.http.get<ProfileResponse>(
      this.profileUrl,
      {
        context: this.requestContext()
      }
    );
  }

  // ==========================================
  // Update user profile
  // ==========================================

  updateProfile(
    request: UpdateProfileRequest
  ): Observable<ProfileResponse> {

    return this.http.put<ProfileResponse>(
      this.profileUrl,
      request,
      {
        context: this.requestContext()
      }
    );
  }

  // ==========================================
  // Upload profile photo
  // ==========================================

  uploadPhoto(
    file: File
  ): Observable<ProfileResponse> {

    const formData = new FormData();

    formData.append('file', file, file.name);

    return this.http.post<ProfileResponse>(
      `${this.profileUrl}/photo`,
      formData,
      {
        context: this.requestContext()
      }
    );
  }

  // ==========================================
  // Request Campaign Owner role
  // ==========================================

  requestOwnerRole(): Observable<OwnerUpgradeResponse> {

    return this.http.post<OwnerUpgradeResponse>(
      `${environment.apiUrl}/auth/request-owner`,
      null,
      {
        context: this.requestContext()
      }
    );
  }

  // ==========================================
  // Request context
  // ==========================================

  private requestContext(): HttpContext {
    return new HttpContext()
      .set(SKIP_ERROR_TOAST, true);
  }
}
