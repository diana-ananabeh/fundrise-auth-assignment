import { TestBed } from '@angular/core/testing';

import {
  provideHttpClient,
  HttpErrorResponse
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach
} from 'vitest';

import { ProfileService } from './profile.service';

import { environment } from '../../../../environments/environment';

import { SKIP_ERROR_TOAST } from '../../../core/http/context-tokens';

import type {
  ProfileResponse,
  UpdateProfileRequest
} from '../../../core/models/profile.models';

describe('ProfileService', () => {

  let service: ProfileService;

  let httpMock: HttpTestingController;

  const profileUrl =
    `${environment.apiUrl}/profile`;

  const profile: ProfileResponse = {

    id: 10,

    fullName: 'Test User',

    email: 'test@example.com',

    phoneNumber: '0791234567',

    photoUrl: null,

    role: 'Backer',

    createdAt: '2026-12-01T10:00:00Z'

  };

  beforeEach(() => {

    TestBed.configureTestingModule({

      providers: [

        provideHttpClient(),

        provideHttpClientTesting()

      ]

    });

    service = TestBed.inject(ProfileService);

    httpMock = TestBed.inject(
      HttpTestingController
    );

  });

  afterEach(() => {

    httpMock.verify();

    TestBed.resetTestingModule();

  });

  // ==========================================
  // Test 1: Get profile
  // ==========================================

  it('should load the current user profile', () => {

    let result: ProfileResponse | undefined;

    service.getProfile().subscribe(response => {

      result = response;

    });

    const req = httpMock.expectOne(profileUrl);

    expect(req.request.method)
      .toBe('GET');

    expect(
      req.request.context.get(SKIP_ERROR_TOAST)
    ).toBe(true);

    req.flush(profile);

    expect(result).toEqual(profile);

  });

  // ==========================================
  // Test 2: Update profile
  // ==========================================

  it('should update the user profile', () => {

    const request: UpdateProfileRequest = {

      fullName: 'Updated User',

      phoneNumber: '+962791234567'

    };

    const updatedProfile: ProfileResponse = {

      ...profile,

      ...request

    };

    let result: ProfileResponse | undefined;

    service.updateProfile(request)
      .subscribe(response => {

        result = response;

      });

    const req = httpMock.expectOne(profileUrl);

    expect(req.request.method)
      .toBe('PUT');

    expect(req.request.body)
      .toEqual(request);

    expect(
      req.request.context.get(SKIP_ERROR_TOAST)
    ).toBe(true);

    req.flush(updatedProfile);

    expect(result).toEqual(updatedProfile);

  });

  // ==========================================
  // Test 3: Upload profile photo
  // ==========================================

  it('should upload photo using multipart form data', () => {

    const file = new File(

      ['test-image'],

      'avatar.png',

      {
        type: 'image/png'
      }

    );

    const updatedProfile: ProfileResponse = {

      ...profile,

      photoUrl: '/uploads/profiles/avatar.png'

    };

    let result: ProfileResponse | undefined;

    service.uploadPhoto(file)
      .subscribe(response => {

        result = response;

      });

    const req = httpMock.expectOne(
      `${profileUrl}/photo`
    );

    expect(req.request.method)
      .toBe('POST');

    expect(req.request.body)
      .toBeInstanceOf(FormData);

    const formData =
      req.request.body as FormData;

    const uploadedFile =
      formData.get('file') as File;

    expect(uploadedFile)
      .toBeInstanceOf(File);

    expect(uploadedFile.name)
      .toBe('avatar.png');

    expect(uploadedFile.type)
      .toBe('image/png');

    expect(uploadedFile.size)
      .toBe(file.size);

    expect(
      req.request.headers.has('Content-Type')
    ).toBe(false);

    expect(
      req.request.context.get(SKIP_ERROR_TOAST)
    ).toBe(true);

    req.flush(updatedProfile);

    expect(result)
      .toEqual(updatedProfile);

  });

  // ==========================================
  // Test 4: Validation error
  // ==========================================

  it('should propagate profile validation errors', () => {

    let receivedError:
      HttpErrorResponse | undefined;

    const problem = {

      errors: {

        PhoneNumber: [

          'Invalid phone number format.'

        ]

      }

    };

    service.updateProfile({

      fullName: 'Test User',

      phoneNumber: '123'

    }).subscribe({

      error: error => {

        receivedError = error;

      }

    });

    const req = httpMock.expectOne(profileUrl);

    req.flush(problem, {

      status: 400,

      statusText: 'Bad Request'

    });

    expect(receivedError?.status)
      .toBe(400);

    expect(receivedError?.error)
      .toEqual(problem);

  });

});