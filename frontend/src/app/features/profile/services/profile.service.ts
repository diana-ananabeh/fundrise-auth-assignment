import {
  Injectable,
  inject,
  signal
} from '@angular/core';

import {
  HttpClient,
  HttpContext
} from '@angular/common/http';

import { Observable, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';

import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

import type {
  ProfileResponse,
  UpdateProfileRequest
} from '../../../core/models/profile.models';

@Injectable({
  providedIn: 'root'
})
export class ProfileService {

  private readonly http = inject(HttpClient);

  private readonly profileUrl =
    `${environment.apiUrl}/profile`;

  private readonly photoUrlState = signal<string | null>(null);
  readonly photoUrl = this.photoUrlState.asReadonly();

  // ==========================================
  // Get current user profile
  // ==========================================

  getProfile(): Observable<ProfileResponse> {

    return this.http.get<ProfileResponse>(
      this.profileUrl,
      {
        context: this.requestContext()
      }
    ).pipe(
      tap((profile) => this.syncPhotoFromProfile(profile))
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
    ).pipe(
      tap((profile) => this.syncPhotoFromProfile(profile))
    );

  }

  // ==========================================
  // Upload profile photo
  // ==========================================

  uploadPhoto(
    file: File
  ): Observable<ProfileResponse> {

    const formData = new FormData();

    formData.append(
      'file',
      file,
      file.name
    );

    return this.http.post<ProfileResponse>(
      `${this.profileUrl}/photo`,
      formData,
      {
        context: this.requestContext()
      }
    ).pipe(
      tap((profile) => this.syncPhotoFromProfile(profile))
    );

  }

  clearCachedPhoto(): void {
    this.photoUrlState.set(null);
  }

  private syncPhotoFromProfile(profile: ProfileResponse): void {
    const raw = profile.photoUrl?.trim();
    if (!raw) {
      this.photoUrlState.set(null);
      return;
    }

    if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) {
      this.photoUrlState.set(raw);
      return;
    }

    const backendOrigin = environment.apiUrl.replace(/\/api\/?$/, '');
    const normalizedPath = raw.startsWith('/') ? raw : `/${raw}`;
    this.photoUrlState.set(`${backendOrigin}${normalizedPath}`);
  }

  // ==========================================
  // Request context
  // ==========================================

  private requestContext(): HttpContext {

    return new HttpContext()
      .set(SKIP_ERROR_TOAST, true);

  }

}
