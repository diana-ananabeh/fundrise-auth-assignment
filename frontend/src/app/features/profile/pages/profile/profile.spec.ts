import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from 'vitest';

import { Profile } from './profile';
import { ProfileService } from '../../services/profile.service';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { environment } from '../../../../../environments/environment';

import type {
  ProfileResponse,
} from '../../../../core/models/profile.models';

import type {
  LoginResponse,
  OwnerUpgradeResponse,
} from '../../../../core/models/auth.models';

describe('Profile', () => {

  let component: Profile;
  let fixture: ComponentFixture<Profile>;

  // ==========================================
  // Mock profile
  // ==========================================

  const profile: ProfileResponse = {
    id: 10,
    fullName: 'Test User',
    email: 'test@example.com',
    phoneNumber: '0791234567',
    photoUrl: null,
    role: 'Backer',
    createdAt: '2026-12-01T10:00:00Z',
  };

  // ==========================================
  // Mock ProfileService
  // ==========================================

  const profileService = {
    getProfile: vi.fn<ProfileService['getProfile']>(),
    updateProfile: vi.fn<ProfileService['updateProfile']>(),
    uploadPhoto: vi.fn<ProfileService['uploadPhoto']>(),
    requestOwnerRole: vi.fn<ProfileService['requestOwnerRole']>(),
  };

  // ==========================================
  // Mock authentication session
  // ==========================================

  const authSession =
    signal<LoginResponse | null>(null);

  const authService = {

    session: authSession.asReadonly(),

    role: () => authSession()?.role ?? null,

    token: () => authSession()?.token ?? null,

    updateProfileName:
      vi.fn<AuthService['updateProfileName']>(),

    saveSession:
      vi.fn<AuthService['saveSession']>(),

  };

  function ownerUpgrade(
    overrides: Partial<OwnerUpgradeResponse> = {},
  ): OwnerUpgradeResponse {

    return {
      id: profile.id,
      role: 'CampaignOwner',
      ownerRoleGrantedAt: new Date().toISOString(),
      token: 'new-owner-token',
      expiresAt: new Date(
        Date.now() + 3600000,
      ).toISOString(),
      ...overrides,
    };

  }

  // ==========================================
  // Mock ToastService
  // ==========================================

  const toastService = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
  };

  // ==========================================
  // Test setup
  // ==========================================

  beforeEach(async () => {

    vi.resetAllMocks();

    authSession.set({
      id: profile.id,
      fullName: profile.fullName,
      email: profile.email,
      role: 'Backer',
      token: 'original-token',
      expiresAt: new Date(
        Date.now() + 3600000,
      ).toISOString(),
    });

    // Simulate profile name synchronization.

    authService.updateProfileName.mockImplementation(
      (id, fullName) => {

        const current = authSession();

        if (!current || current.id !== id) {
          return false;
        }

        authSession.set({
          ...current,
          fullName,
        });

        return true;

      },
    );

    // Simulate saving an upgraded session.

    authService.saveSession.mockImplementation(
      response => {

        const current = authSession();

        if (!current || current.id !== response.id) {
          return false;
        }

        authSession.set({
          ...current,
          role: response.role,
          token: response.token,
          expiresAt: response.expiresAt,
        });

        return true;

      },
    );

    profileService.getProfile.mockReturnValue(
      of(profile),
    );

    await TestBed.configureTestingModule({

      imports: [Profile],

      providers: [
        {
          provide: ProfileService,
          useValue: profileService,
        },
        {
          provide: AuthService,
          useValue: authService,
        },
        {
          provide: ToastService,
          useValue: toastService,
        },
      ],

    }).compileComponents();

  });

  function createComponent(): void {

    fixture = TestBed.createComponent(Profile);

    component = fixture.componentInstance;

    fixture.detectChanges();

  }

  // ==========================================
  // Profile loading and display
  // ==========================================

  it('should create the profile component', () => {

    createComponent();

    expect(component).toBeTruthy();

  });

  it('should load the current user profile', () => {

    createComponent();

    expect(profileService.getProfile)
      .toHaveBeenCalledTimes(1);

    expect(component.profile())
      .toEqual(profile);

    expect(component.loading())
      .toBe(false);

  });

  it('should populate the editable profile form', () => {

    createComponent();

    expect(
      component.profileForm.getRawValue(),
    ).toEqual({
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber,
    });

    expect(component.profileForm.pristine)
      .toBe(true);

  });

  it('should display the user initials', () => {

    createComponent();

    expect(component.initials())
      .toBe('TU');

  });

  it('should display Campaign Owner as a readable role', () => {

    profileService.getProfile.mockReturnValue(
      of({
        ...profile,
        role: 'CampaignOwner',
      }),
    );

    createComponent();

    expect(component.roleLabel())
      .toBe('Campaign Owner');

  });

  // ==========================================
  // REVIEW FIX: Role mismatch warning
  // ==========================================

  it('should not warn when the profile and session roles match', () => {

    createComponent();

    expect(component.roleMismatch())
      .toBe(false);

    expect(
      fixture.nativeElement.querySelector(
        '#profile-role-mismatch',
      ),
    ).toBeNull();

  });

  it.each([
    ['Backer', 'CampaignOwner'],
    ['Admin', 'Backer'],
    ['CampaignOwner', 'Admin'],
  ] as const)(
    'should warn when the session role %s differs from the profile role %s',
    (sessionRole, profileRole) => {

      authSession.update(current => ({
        ...current!,
        role: sessionRole,
      }));

      profileService.getProfile.mockReturnValue(
        of({
          ...profile,
          role: profileRole,
        }),
      );

      const originalSession = authSession();

      createComponent();

      expect(component.roleMismatch())
        .toBe(true);

      const warning =
        fixture.nativeElement.querySelector(
          '#profile-role-mismatch',
        ) as HTMLElement | null;

      expect(warning)
        .not.toBeNull();

      expect(warning?.textContent)
        .toContain('sign out and sign in');

      expect(component.profile()?.role)
        .toBe(profileRole);

      // The existing authentication session
      // must remain unchanged.

      expect(authSession())
        .toEqual(originalSession);

      expect(authService.saveSession)
        .not.toHaveBeenCalled();

      expect(component.canRequestOwner())
        .toBe(false);

    },
  );

  it('should clear the role warning when a fresh matching session is available', () => {

    profileService.getProfile.mockReturnValue(
      of({
        ...profile,
        role: 'CampaignOwner',
      }),
    );

    createComponent();

    expect(component.roleMismatch())
      .toBe(true);

    // Simulate a newly authenticated session.

    authSession.update(current => ({
      ...current!,
      role: 'CampaignOwner',
      token: 'fresh-owner-token',
    }));

    fixture.detectChanges();

    expect(component.roleMismatch())
      .toBe(false);

    expect(
      fixture.nativeElement.querySelector(
        '#profile-role-mismatch',
      ),
    ).toBeNull();

  });

  it('should display email and role as read-only', () => {

    createComponent();

    const element =
      fixture.nativeElement as HTMLElement;

    const email =
      element.querySelector<HTMLInputElement>(
        '#email',
      );

    const role =
      element.querySelector<HTMLInputElement>(
        '#role',
      );

    expect(email?.readOnly)
      .toBe(true);

    expect(email?.value)
      .toBe(profile.email);

    expect(role?.readOnly)
      .toBe(true);

    expect(role?.value)
      .toBe('Backer');

  });

  // ==========================================
  // Profile updates
  // ==========================================

  it('should update valid profile information', () => {

    createComponent();

    const updatedProfile: ProfileResponse = {
      ...profile,
      fullName: 'Updated User',
      phoneNumber: '0781234567',
    };

    profileService.updateProfile.mockReturnValue(
      of(updatedProfile),
    );

    component.profileForm.setValue({
      fullName: 'Updated User',
      phoneNumber: '0781234567',
    });

    component.saveProfile();

    expect(profileService.updateProfile)
      .toHaveBeenCalledWith({
        fullName: 'Updated User',
        phoneNumber: '0781234567',
      });

    expect(component.profile())
      .toEqual(updatedProfile);

    expect(toastService.showSuccess)
      .toHaveBeenCalledWith(
        'Profile updated successfully.',
      );

    expect(component.saving())
      .toBe(false);

    expect(component.profileForm.pristine)
      .toBe(true);

  });

  it('should trim editable values before saving', () => {

    createComponent();

    profileService.updateProfile.mockReturnValue(
      of({
        ...profile,
        fullName: 'Updated User',
      }),
    );

    component.profileForm.setValue({
      fullName: '  Updated User  ',
      phoneNumber: ' 0791234567 ',
    });

    component.saveProfile();

    expect(profileService.updateProfile)
      .toHaveBeenCalledWith({
        fullName: 'Updated User',
        phoneNumber: '0791234567',
      });

  });

  // ==========================================
  // Profile validation
  // ==========================================

  it('should not submit an empty full name', () => {

    createComponent();

    component.fullName.setValue('');

    component.saveProfile();

    expect(component.fullName.invalid)
      .toBe(true);

    expect(profileService.updateProfile)
      .not.toHaveBeenCalled();

  });

  it('should reject a whitespace-only full name', () => {

    createComponent();

    component.fullName.setValue('   ');

    component.saveProfile();

    expect(component.fullName.invalid)
      .toBe(true);

    expect(profileService.updateProfile)
      .not.toHaveBeenCalled();

  });

  it('should reject an invalid phone number', () => {

    createComponent();

    component.phoneNumber.setValue('12345');

    component.saveProfile();

    expect(component.phoneNumber.invalid)
      .toBe(true);

    expect(profileService.updateProfile)
      .not.toHaveBeenCalled();

  });

  it.each([
    '0791234567',
    '+962791234567',
    '079-123-4567',
  ])(
    'should accept the phone format %s',
    (phone) => {

      createComponent();

      component.phoneNumber.setValue(phone);

      expect(component.phoneNumber.valid)
        .toBe(true);

    },
  );

  it('should reject a name longer than 150 characters', () => {

    createComponent();

    component.fullName.setValue(
      'a'.repeat(151),
    );

    expect(
      component.fullName.hasError('maxlength'),
    ).toBe(true);

  });

  it('should not send requests for unchanged values', () => {

    createComponent();

    component.saveProfile();

    expect(profileService.updateProfile)
      .not.toHaveBeenCalled();

  });

  it('should restore the original form on cancel', () => {

    createComponent();

    component.fullName.setValue(
      'Changed User',
    );

    component.phoneNumber.setValue(
      '0781234567',
    );

    component.resetForm();

    expect(
      component.profileForm.getRawValue(),
    ).toEqual({
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber,
    });

    expect(component.profileForm.pristine)
      .toBe(true);

  });

  // ==========================================
  // Profile error handling
  // ==========================================

  it('should display a profile loading error', () => {

    profileService.getProfile.mockReturnValue(

      throwError(
        () => new HttpErrorResponse({
          status: 500,
        }),
      ),

    );

    createComponent();

    expect(component.loadError())
      .toBeTruthy();

    expect(component.profile())
      .toBeNull();

    expect(component.loading())
      .toBe(false);

  });

  it('should retry loading after a failed request', () => {

    profileService.getProfile.mockReturnValueOnce(

      throwError(
        () => new HttpErrorResponse({
          status: 500,
        }),
      ),

    );

    createComponent();

    component.loadProfile();

    expect(profileService.getProfile)
      .toHaveBeenCalledTimes(2);

    expect(component.profile())
      .toEqual(profile);

    expect(component.loadError())
      .toBe('');

  });

  it('should display backend field validation errors', () => {

    createComponent();

    profileService.updateProfile.mockReturnValue(

      throwError(
        () => new HttpErrorResponse({

          status: 400,

          error: {
            title: 'Validation failed',
            errors: {
              PhoneNumber: [
                'Invalid phone number.',
              ],
            },
          },

        }),
      ),

    );

    component.phoneNumber.setValue(
      '0781234567',
    );

    component.saveProfile();

    expect(
      component.phoneNumber.getError('server'),
    ).toBe('Invalid phone number.');

    expect(component.phoneNumber.touched)
      .toBe(true);

    // REVIEW FIX: Verify the improved banner text.

    expect(component.saveError())
      .toBe(
        'Please correct the highlighted fields and try again.',
      );

    expect(component.saving())
      .toBe(false);

    expect(component.profile())
      .toEqual(profile);

  });

  // ==========================================
  // REVIEW FIX: Improved API error details
  // ==========================================

  it('should display a non-field validation detail from the backend', () => {

    createComponent();

    profileService.updateProfile.mockReturnValue(

      throwError(
        () => new HttpErrorResponse({
          status: 400,
          error: {
            detail: 'The profile update could not be accepted.',
          },
        }),
      ),

    );

    component.fullName.setValue(
      'Updated User',
    );

    component.saveProfile();

    expect(component.saveError())
      .toBe(
        'The profile update could not be accepted.',
      );

    expect(component.fullName.hasError('server'))
      .toBe(false);

    expect(component.profile())
      .toEqual(profile);

  });

  it.each([
    [
      'Only active accounts may update their profiles.',
      'Only active accounts may update their profiles.',
    ],
    [
      '   ',
      'You do not have permission to perform this action.',
    ],
  ])(
    'should display an appropriate forbidden response for detail %j',
    (detail, expected) => {

      createComponent();

      profileService.updateProfile.mockReturnValue(

        throwError(
          () => new HttpErrorResponse({
            status: 403,
            error: {
              detail,
            },
          }),
        ),

      );

      component.fullName.setValue(
        'Updated User',
      );

      component.saveProfile();

      expect(component.saveError())
        .toBe(expected);

      expect(component.profile())
        .toEqual(profile);

      expect(component.saving())
        .toBe(false);

      expect(toastService.showSuccess)
        .not.toHaveBeenCalled();

    },
  );

  it('should preserve profile data when saving fails', () => {

    createComponent();

    profileService.updateProfile.mockReturnValue(

      throwError(
        () => new HttpErrorResponse({
          status: 500,
        }),
      ),

    );

    component.fullName.setValue(
      'Changed User',
    );

    component.saveProfile();

    expect(component.profile())
      .toEqual(profile);

    expect(component.fullName.value)
      .toBe('Changed User');

    expect(component.saveError())
      .toBeTruthy();

    expect(component.saving())
      .toBe(false);

    expect(toastService.showSuccess)
      .not.toHaveBeenCalled();

  });

  it('should prevent duplicate update requests', () => {

    createComponent();

    const response =
      new Subject<ProfileResponse>();

    profileService.updateProfile.mockReturnValue(
      response.asObservable(),
    );

    component.fullName.setValue(
      'Updated User',
    );

    component.saveProfile();
    component.saveProfile();

    expect(profileService.updateProfile)
      .toHaveBeenCalledTimes(1);

    expect(component.saving())
      .toBe(true);

    response.next({
      ...profile,
      fullName: 'Updated User',
    });

    response.complete();

    expect(component.saving())
      .toBe(false);

  });

  // ==========================================
  // Profile photo preview and upload
  // ==========================================

  describe('Profile photo', () => {

    const photoPath =
      '/uploads/profiles/test-photo.png';

    const previewUrl =
      'blob:profile-preview';

    const createPreview = vi.fn(
      (_file: Blob) => previewUrl,
    );

    const revokePreview =
      vi.fn<(url: string) => void>();

    function createImage(
      name = 'profile.png',
      type = 'image/png',
    ): File {

      return new File(
        ['mock-image-content'],
        name,
        { type },
      );

    }

    beforeEach(() => {

      createPreview.mockReturnValue(
        previewUrl,
      );

      vi.stubGlobal(
        'URL',
        class extends URL {

          static override createObjectURL =
            createPreview;

          static override revokeObjectURL =
            revokePreview;

        },
      );

    });

    afterEach(() => {

      try {

        fixture?.destroy();

      } finally {

        vi.unstubAllGlobals();

      }

    });

    // =======================================
    // Existing photo and preview
    // =======================================

    it('should display initials when no photo exists', () => {

      createComponent();

      expect(component.savedPhotoUrl())
        .toBeNull();

      expect(component.visiblePhotoUrl())
        .toBeNull();

      expect(component.initials())
        .toBe('TU');

    });

    it('should resolve an existing relative photo URL', () => {

      profileService.getProfile.mockReturnValue(

        of({
          ...profile,
          photoUrl: photoPath,
        }),

      );

      createComponent();

      const expectedUrl =
        `${environment.apiOrigin.replace(/\/$/, '')}${photoPath}`;

      expect(component.savedPhotoUrl())
        .toBe(expectedUrl);

      expect(component.visiblePhotoUrl())
        .toBe(expectedUrl);

    });

    // =======================================
    // Absolute avatar URLs
    // =======================================

    it.each([
      'https://cdn.example.com/avatars/profile.png',
      'http://cdn.example.com/avatars/profile.png',
    ])(
      'should preserve the absolute avatar URL %s',
      (url) => {

        profileService.getProfile.mockReturnValue(
          of({
            ...profile,
            photoUrl: url,
          }),
        );

        createComponent();

        expect(component.savedPhotoUrl())
          .toBe(url);

        expect(component.visiblePhotoUrl())
          .toBe(url);

      },
    );

    it('should resolve a relative photo URL without a leading slash', () => {

      profileService.getProfile.mockReturnValue(

        of({
          ...profile,
          photoUrl: photoPath.slice(1),
        }),

      );

      createComponent();

      expect(component.savedPhotoUrl())
        .toBe(
          environment.apiOrigin.replace(/\/$/, '') +
          photoPath,
        );

    });

    it('should display initials when the photo URL is blank', () => {

      profileService.getProfile.mockReturnValue(

        of({
          ...profile,
          photoUrl: '   ',
        }),

      );

      createComponent();

      expect(component.savedPhotoUrl())
        .toBeNull();

      expect(component.visiblePhotoUrl())
        .toBeNull();

      expect(component.initials())
        .toBe('TU');

    });

    it('should preview a selected image without uploading it', () => {

      createComponent();

      const file =
        createImage();

      component.selectPhoto(file);

      expect(component.selectedPhoto())
        .toBe(file);

      expect(component.photoPreviewUrl())
        .toBe(previewUrl);

      expect(component.visiblePhotoUrl())
        .toBe(previewUrl);

      expect(createPreview)
        .toHaveBeenCalledWith(file);

      expect(profileService.uploadPhoto)
        .not.toHaveBeenCalled();

    });

    // =======================================
    // Image validation
    // =======================================

    it.each([
      ['profile.jpg', 'image/jpeg'],
      ['profile.jpeg', 'image/jpeg'],
      ['profile.png', 'image/png'],
      ['profile.webp', 'image/webp'],
      ['PROFILE.PNG', 'image/png'],
    ])(
      'should accept the supported image %s',
      (name, type) => {

        createComponent();

        const file =
          createImage(name, type);

        component.selectPhoto(file);

        expect(component.selectedPhoto())
          .toBe(file);

        expect(component.photoError())
          .toBe('');

      },
    );

    it('should reject an unsupported file extension', () => {

      createComponent();

      const file = new File(
        ['document-content'],
        'document.pdf',
        { type: 'application/pdf' },
      );

      component.selectPhoto(file);

      expect(component.selectedPhoto())
        .toBeNull();

      expect(component.photoPreviewUrl())
        .toBeNull();

      expect(component.photoError())
        .toContain(
          'Only JPG, JPEG, PNG and WEBP',
        );

      expect(profileService.uploadPhoto)
        .not.toHaveBeenCalled();

    });

    // =======================================
    // MIME type validation
    // =======================================

    it.each([
      ['evil.png', 'application/pdf'],
      ['profile.png', 'image/jpeg'],
      ['profile.jpg', 'image/webp'],
      ['profile.webp', 'image/gif'],
    ])(
      'should reject %s with mismatched MIME type %s',
      (name, type) => {

        createComponent();

        component.selectPhoto(
          createImage(name, type),
        );

        expect(component.selectedPhoto())
          .toBeNull();

        expect(component.photoPreviewUrl())
          .toBeNull();

        expect(component.photoError())
          .toContain(
            'does not match its file extension',
          );

        expect(createPreview)
          .not.toHaveBeenCalled();

        expect(profileService.uploadPhoto)
          .not.toHaveBeenCalled();

      },
    );

    it('should accept a supported extension with an empty MIME type', () => {

      createComponent();

      const file =
        createImage('profile.png', '');

      component.selectPhoto(file);

      expect(component.selectedPhoto())
        .toBe(file);

      expect(component.photoPreviewUrl())
        .toBe(previewUrl);

      expect(component.photoError())
        .toBe('');

    });

    it('should reject an empty image', () => {

      createComponent();

      const file = new File(
        [],
        'empty.png',
        { type: 'image/png' },
      );

      component.selectPhoto(file);

      expect(component.selectedPhoto())
        .toBeNull();

      expect(component.photoError())
        .toBe(
          'Please select a non-empty image.',
        );

    });

    it('should reject images larger than 2 MB', () => {

      createComponent();

      const file = new File(
        [new Uint8Array(2 * 1024 * 1024 + 1)],
        'large.png',
        { type: 'image/png' },
      );

      component.selectPhoto(file);

      expect(component.selectedPhoto())
        .toBeNull();

      expect(component.photoError())
        .toBe(
          'Image must not exceed 2 MB.',
        );

      expect(profileService.uploadPhoto)
        .not.toHaveBeenCalled();

    });

    it('should accept an image exactly 2 MB in size', () => {

      createComponent();

      const file = new File(
        [new Uint8Array(2 * 1024 * 1024)],
        'boundary.png',
        { type: 'image/png' },
      );

      component.selectPhoto(file);

      expect(component.selectedPhoto())
        .toBe(file);

      expect(component.photoError())
        .toBe('');

    });

    // =======================================
    // Preserve valid photo selection
    // =======================================

    it.each([
      [
        'unsupported extension',

        () => createImage(
          'document.pdf',
          'application/pdf',
        ),
      ],
      [
        'mismatched MIME type',

        () => createImage(
          'evil.png',
          'application/pdf',
        ),
      ],
      [
        'empty file',

        () => new File(
          [],
          'empty.png',
          { type: 'image/png' },
        ),
      ],
      [
        'oversized file',

        () => new File(
          [new Uint8Array(2 * 1024 * 1024 + 1)],
          'large.png',
          { type: 'image/png' },
        ),
      ],
    ] as const)(
      'should preserve a valid selection after selecting an invalid %s',
      (_label, invalidFile) => {

        createComponent();

        const original =
          createImage();

        component.selectPhoto(original);

        component.selectPhoto(
          invalidFile(),
        );

        expect(component.selectedPhoto())
          .toBe(original);

        expect(component.photoPreviewUrl())
          .toBe(previewUrl);

        expect(component.visiblePhotoUrl())
          .toBe(previewUrl);

        expect(component.photoError())
          .not.toBe('');

        expect(createPreview)
          .toHaveBeenCalledTimes(1);

        expect(revokePreview)
          .not.toHaveBeenCalled();

        expect(profileService.uploadPhoto)
          .not.toHaveBeenCalled();

      },
    );

    it('should preserve the previous selection if creating a new preview fails', () => {

      createComponent();

      const original =
        createImage();

      component.selectPhoto(original);

      createPreview.mockImplementationOnce(() => {

        throw new Error(
          'Unable to create object URL',
        );

      });

      component.selectPhoto(
        createImage('replacement.png'),
      );

      expect(component.selectedPhoto())
        .toBe(original);

      expect(component.photoPreviewUrl())
        .toBe(previewUrl);

      expect(component.visiblePhotoUrl())
        .toBe(previewUrl);

      expect(component.photoError())
        .toBe(
          'Unable to preview the selected image.',
        );

      expect(revokePreview)
        .not.toHaveBeenCalled();

    });

    it('should release the old preview only after creating a valid replacement', () => {

      createComponent();

      const original =
        createImage();

      const replacement =
        createImage('replacement.png');

      const replacementUrl =
        'blob:replacement-preview';

      component.selectPhoto(original);

      createPreview.mockReturnValueOnce(
        replacementUrl,
      );

      component.selectPhoto(replacement);

      expect(component.selectedPhoto())
        .toBe(replacement);

      expect(component.photoPreviewUrl())
        .toBe(replacementUrl);

      expect(component.visiblePhotoUrl())
        .toBe(replacementUrl);

      expect(component.photoError())
        .toBe('');

      expect(createPreview)
        .toHaveBeenCalledWith(replacement);

      expect(revokePreview)
        .toHaveBeenCalledTimes(1);

      expect(revokePreview)
        .toHaveBeenCalledWith(previewUrl);

      expect(revokePreview)
        .not.toHaveBeenCalledWith(replacementUrl);

    });

    // =======================================
    // Photo cancellation
    // =======================================

    it('should cancel the selected photo and release its preview', () => {

      createComponent();

      component.selectPhoto(
        createImage(),
      );

      component.cancelPhotoSelection();

      expect(component.selectedPhoto())
        .toBeNull();

      expect(component.photoPreviewUrl())
        .toBeNull();

      expect(component.photoError())
        .toBe('');

      expect(revokePreview)
        .toHaveBeenCalledWith(previewUrl);

      expect(profileService.uploadPhoto)
        .not.toHaveBeenCalled();

    });

    it('should restore the saved photo after cancelling a preview', () => {

      profileService.getProfile.mockReturnValue(

        of({
          ...profile,
          photoUrl: photoPath,
        }),

      );

      createComponent();

      const originalUrl =
        component.savedPhotoUrl();

      component.selectPhoto(
        createImage(),
      );

      expect(component.visiblePhotoUrl())
        .toBe(previewUrl);

      component.cancelPhotoSelection();

      expect(component.visiblePhotoUrl())
        .toBe(originalUrl);

    });

    // =======================================
    // Successful photo upload
    // =======================================

    it('should upload the selected photo successfully', () => {

      createComponent();

      const file =
        createImage();

      const updatedProfile: ProfileResponse = {
        ...profile,
        photoUrl: photoPath,
      };

      profileService.uploadPhoto.mockReturnValue(
        of(updatedProfile),
      );

      component.selectPhoto(file);

      component.uploadProfilePhoto();

      expect(profileService.uploadPhoto)
        .toHaveBeenCalledWith(file);

      expect(component.profile())
        .toEqual(updatedProfile);

      expect(component.selectedPhoto())
        .toBeNull();

      expect(component.photoPreviewUrl())
        .toBeNull();

      expect(component.uploadingPhoto())
        .toBe(false);

      expect(toastService.showSuccess)
        .toHaveBeenCalledWith(
          'Profile photo updated successfully.',
        );

      expect(revokePreview)
        .toHaveBeenCalledWith(previewUrl);

    });

    it('should preserve unsaved personal information during photo upload', () => {

      createComponent();

      component.fullName.setValue(
        'Unsaved Name',
      );

      profileService.uploadPhoto.mockReturnValue(

        of({
          ...profile,
          photoUrl: photoPath,
        }),

      );

      component.selectPhoto(
        createImage(),
      );

      component.uploadProfilePhoto();

      expect(component.fullName.value)
        .toBe('Unsaved Name');

      expect(component.profile()?.fullName)
        .toBe(profile.fullName);

      expect(component.profile()?.photoUrl)
        .toBe(photoPath);

    });

    // =======================================
    // Photo upload errors and guards
    // =======================================

    it('should display backend errors for invalid image content', () => {

      createComponent();

      profileService.uploadPhoto.mockReturnValue(

        throwError(
          () => new HttpErrorResponse({

            status: 400,

            error: {
              detail: 'Invalid image content.',
            },

          }),
        ),

      );

      const file =
        createImage();

      component.selectPhoto(file);

      component.uploadProfilePhoto();

      expect(component.photoError())
        .toBe('Invalid image content.');

      expect(component.uploadingPhoto())
        .toBe(false);

      expect(component.selectedPhoto())
        .toBe(file);

      expect(component.profile())
        .toEqual(profile);

      expect(toastService.showSuccess)
        .not.toHaveBeenCalled();

    });

    it('should prevent upload when no photo is selected', () => {

      createComponent();

      component.uploadProfilePhoto();

      expect(profileService.uploadPhoto)
        .not.toHaveBeenCalled();

    });

    it('should prevent duplicate photo upload requests', () => {

      createComponent();

      const response =
        new Subject<ProfileResponse>();

      profileService.uploadPhoto.mockReturnValue(
        response.asObservable(),
      );

      component.selectPhoto(
        createImage(),
      );

      component.uploadProfilePhoto();

      component.uploadProfilePhoto();

      expect(profileService.uploadPhoto)
        .toHaveBeenCalledTimes(1);

      expect(component.uploadingPhoto())
        .toBe(true);

      response.next({
        ...profile,
        photoUrl: photoPath,
      });

      response.complete();

      expect(component.uploadingPhoto())
        .toBe(false);

    });

    it('should block personal information updates during photo upload', () => {

      createComponent();

      const response =
        new Subject<ProfileResponse>();

      profileService.uploadPhoto.mockReturnValue(
        response.asObservable(),
      );

      component.fullName.setValue(
        'Updated Name',
      );

      component.selectPhoto(
        createImage(),
      );

      component.uploadProfilePhoto();

      component.saveProfile();

      expect(profileService.updateProfile)
        .not.toHaveBeenCalled();

      response.complete();

    });

    // =======================================
    // Image errors and cleanup
    // =======================================

    it('should display initials when the saved image fails to load', () => {

      profileService.getProfile.mockReturnValue(

        of({
          ...profile,
          photoUrl: photoPath,
        }),

      );

      createComponent();

      const savedUrl =
        component.savedPhotoUrl()!;

      component.onPhotoError(savedUrl);

      expect(component.visiblePhotoUrl())
        .toBeNull();

      expect(component.initials())
        .toBe('TU');

    });

    it('should reject a selected image that cannot be displayed', () => {

      createComponent();

      component.selectPhoto(
        createImage(),
      );

      component.onPhotoError(previewUrl);

      expect(component.selectedPhoto())
        .toBeNull();

      expect(component.photoPreviewUrl())
        .toBeNull();

      expect(component.photoError())
        .toBe(
          'The selected file could not be displayed as an image.',
        );

    });

    it('should release the preview when the component is destroyed', () => {

      createComponent();

      component.selectPhoto(
        createImage(),
      );

      fixture.destroy();

      expect(revokePreview)
        .toHaveBeenCalledWith(previewUrl);

    });

  });

  // ==========================================
  // Owner role request and session synchronization
  // ==========================================

  describe('Owner role request and session synchronization', () => {

    // =======================================
    // Synchronize the header username
    // =======================================

    it('should synchronize the loaded profile name with the active session', () => {

      authSession.update(current => ({
        ...current!,
        fullName: 'Old Name',
      }));

      createComponent();

      expect(authService.updateProfileName)
        .toHaveBeenCalledWith(
          profile.id,
          profile.fullName,
        );

      expect(authSession()?.fullName)
        .toBe(profile.fullName);

    });

    it('should synchronize the updated name after a successful save', () => {

      createComponent();

      const updated = {
        ...profile,
        fullName: 'New Name',
      };

      profileService.updateProfile.mockReturnValue(
        of(updated),
      );

      component.fullName.setValue(
        updated.fullName,
      );

      component.saveProfile();

      expect(authSession()?.fullName)
        .toBe(updated.fullName);

      expect(authSession()?.token)
        .toBe('original-token');

      expect(authSession()?.role)
        .toBe('Backer');

    });

    // =======================================
    // Role-based visibility
    // =======================================

    it('should show the Owner request action for a Backer', () => {

      createComponent();

      expect(
        fixture.nativeElement.querySelector(
          '#request-owner',
        ),
      ).not.toBeNull();

    });

    for (
      const role of ['CampaignOwner', 'Admin'] as const
    ) {

      it('should hide the Owner request action for ' + role, () => {

        authSession.update(current => ({
          ...current!,
          role,
        }));

        profileService.getProfile.mockReturnValue(

          of({
            ...profile,
            role,
          }),

        );

        createComponent();

        expect(
          fixture.nativeElement.querySelector(
            '#request-owner',
          ),
        ).toBeNull();

        component.startOwnerRequest();

        component.requestOwnerRole();

        expect(profileService.requestOwnerRole)
          .not.toHaveBeenCalled();

      });

    }

    // =======================================
    // Owner request confirmation
    // =======================================

    it('should require confirmation and allow cancelling without submitting', () => {

      createComponent();

      component.requestOwnerRole();

      expect(profileService.requestOwnerRole)
        .not.toHaveBeenCalled();

      fixture.nativeElement.querySelector(
        '#request-owner',
      ).click();

      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector(
          '#confirm-owner-request',
        ),
      ).not.toBeNull();

      fixture.nativeElement.querySelector(
        '#cancel-owner-request',
      ).click();

      fixture.detectChanges();

      expect(component.confirmingOwner())
        .toBe(false);

      expect(profileService.requestOwnerRole)
        .not.toHaveBeenCalled();

    });

    // =======================================
    // Successful Owner role upgrade
    // =======================================

    it('should save the new session and update the role only after backend success', () => {

      createComponent();

      const response =
        ownerUpgrade();

      const before =
        authSession()!;

      profileService.requestOwnerRole.mockReturnValue(
        of(response),
      );

      component.fullName.setValue(
        'Unsaved Name',
      );

      component.startOwnerRequest();

      component.requestOwnerRole();

      fixture.detectChanges();

      expect(profileService.requestOwnerRole)
        .toHaveBeenCalledTimes(1);

      expect(authService.saveSession)
        .toHaveBeenCalledWith(response);

      expect(authSession()).toEqual({
        ...before,
        role: response.role,
        token: response.token,
        expiresAt: response.expiresAt,
      });

      expect(component.roleLabel())
        .toBe('Campaign Owner');

      expect(component.profile()?.role)
        .toBe('CampaignOwner');

      // REVIEW FIX:
      // A successful role upgrade with a fresh token
      // must not display the role mismatch warning.

      expect(component.roleMismatch())
        .toBe(false);

      expect(
        fixture.nativeElement.querySelector(
          '#profile-role-mismatch',
        ),
      ).toBeNull();

      expect(component.fullName.value)
        .toBe('Unsaved Name');

      expect(
        fixture.nativeElement.querySelector(
          '#request-owner',
        ),
      ).toBeNull();

      expect(component.requestingOwner())
        .toBe(false);

      expect(toastService.showSuccess)
        .toHaveBeenCalledWith(
          'You are now a Campaign Owner.',
        );

    });

    // =======================================
    // Pending requests and duplicate protection
    // =======================================

    it('should prevent duplicate requests and personal edits while requesting', () => {

      createComponent();

      const response =
        new Subject<OwnerUpgradeResponse>();

      profileService.requestOwnerRole.mockReturnValue(
        response,
      );

      component.startOwnerRequest();

      component.requestOwnerRole();

      component.requestOwnerRole();

      component.fullName.setValue('Changed');

      component.saveProfile();

      component.cancelOwnerRequest();

      expect(component.confirmingOwner())
        .toBe(true);

      expect(component.requestingOwner())
        .toBe(true);

      expect(profileService.requestOwnerRole)
        .toHaveBeenCalledTimes(1);

      expect(profileService.updateProfile)
        .not.toHaveBeenCalled();

      expect(authService.saveSession)
        .not.toHaveBeenCalled();

      response.next(
        ownerUpgrade(),
      );

      response.complete();

      expect(component.requestingOwner())
        .toBe(false);

    });

    // =======================================
    // Forbidden Owner request
    // =======================================

    it('should preserve the Backer session and show an error for a forbidden request', () => {

      createComponent();

      const before =
        authSession();

      profileService.requestOwnerRole.mockReturnValue(

        throwError(
          () => new HttpErrorResponse({
            status: 403,
          }),
        ),

      );

      component.startOwnerRequest();

      component.requestOwnerRole();

      expect(authSession())
        .toEqual(before);

      expect(component.profile()?.role)
        .toBe('Backer');

      expect(component.ownerError())
        .toContain('permission');

      expect(authService.saveSession)
        .not.toHaveBeenCalled();

      expect(toastService.showSuccess)
        .not.toHaveBeenCalled();

      expect(component.requestingOwner())
        .toBe(false);

    });

    // =======================================
    // Mismatched user identity
    // =======================================

    it('should reject an Owner response for another account', () => {

      createComponent();

      profileService.requestOwnerRole.mockReturnValue(

        of(
          ownerUpgrade({
            id: profile.id + 1,
          }),
        ),

      );

      component.startOwnerRequest();

      component.requestOwnerRole();

      expect(authService.saveSession)
        .not.toHaveBeenCalled();

      expect(component.profile()?.role)
        .toBe('Backer');

      expect(component.ownerError())
        .toContain('valid Owner session');

    });

    // =======================================
    // Invalid role upgrade response
    // =======================================

    it('should reject a response that does not grant the Owner role', () => {

      createComponent();

      profileService.requestOwnerRole.mockReturnValue(

        of(
          ownerUpgrade({
            role: 'Backer',
          }),
        ),

      );

      component.startOwnerRequest();

      component.requestOwnerRole();

      expect(authService.saveSession)
        .not.toHaveBeenCalled();

      expect(component.profile()?.role)
        .toBe('Backer');

    });

    // =======================================
    // Session changed during request
    // =======================================

    it('should not apply an upgrade after the session changes', () => {

      createComponent();

      const response =
        new Subject<OwnerUpgradeResponse>();

      profileService.requestOwnerRole.mockReturnValue(
        response,
      );

      component.startOwnerRequest();

      component.requestOwnerRole();

      // Simulate logout while the request is pending.

      authSession.set(null);

      response.next(
        ownerUpgrade(),
      );

      response.complete();

      expect(authService.saveSession)
        .not.toHaveBeenCalled();

      expect(component.profile()?.role)
        .toBe('Backer');

      expect(component.ownerError())
        .toContain('session changed');

    });

    // =======================================
    // Session saving failure
    // =======================================

    it('should not display an upgraded role if session saving fails', () => {

      createComponent();

      authService.saveSession.mockReturnValue(false);

      profileService.requestOwnerRole.mockReturnValue(
        of(ownerUpgrade()),
      );

      component.startOwnerRequest();

      component.requestOwnerRole();

      expect(component.profile()?.role)
        .toBe('Backer');

      expect(component.ownerError())
        .toContain('Unable to update your session');

      expect(toastService.showSuccess)
        .not.toHaveBeenCalled();

    });

  });

});