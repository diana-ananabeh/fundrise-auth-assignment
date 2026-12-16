import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';

import {
  describe,
  it,
  expect,
  beforeEach,
  vi,
} from 'vitest';

import { Profile } from './profile';
import { ProfileService } from '../../services/profile.service';
import { ToastService } from '../../../../core/toast/toast.service';

import type {
  ProfileResponse,
} from '../../../../core/models/profile.models';

describe('Profile', () => {
  let component: Profile;
  let fixture: ComponentFixture<Profile>;

  const profile: ProfileResponse = {
    id: 10,
    fullName: 'Test User',
    email: 'test@example.com',
    phoneNumber: '0791234567',
    photoUrl: null,
    role: 'Backer',
    createdAt: '2026-12-01T10:00:00Z',
  };

  const profileService = {
    getProfile: vi.fn<ProfileService['getProfile']>(),
    updateProfile: vi.fn<ProfileService['updateProfile']>(),
  };

  const toastService = {
    showSuccess: vi.fn(),
    showError: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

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

  it('should create the profile component', () => {
    createComponent();

    expect(component).toBeTruthy();
  });

  it('should load the current user profile', () => {
    createComponent();

    expect(profileService.getProfile)
      .toHaveBeenCalledTimes(1);

    expect(component.profile()).toEqual(profile);
    expect(component.loading()).toBe(false);
  });

  it('should populate the editable profile form', () => {
    createComponent();

    expect(component.profileForm.getRawValue())
      .toEqual({
        fullName: profile.fullName,
        phoneNumber: profile.phoneNumber,
      });

    expect(component.profileForm.pristine).toBe(true);
  });

  it('should display the user initials', () => {
    createComponent();

    expect(component.initials()).toBe('TU');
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

  it('should display email and role as read-only', () => {
    createComponent();

    const element = fixture.nativeElement as HTMLElement;

    const email = element.querySelector<HTMLInputElement>(
      '#email',
    );

    const role = element.querySelector<HTMLInputElement>(
      '#role',
    );

    expect(email?.readOnly).toBe(true);
    expect(email?.value).toBe(profile.email);

    expect(role?.readOnly).toBe(true);
    expect(role?.value).toBe('Backer');
  });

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

    expect(component.profile()).toEqual(updatedProfile);

    expect(toastService.showSuccess)
      .toHaveBeenCalledWith(
        'Profile updated successfully.',
      );

    expect(component.saving()).toBe(false);
    expect(component.profileForm.pristine).toBe(true);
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

  it('should not submit an empty full name', () => {
    createComponent();

    component.fullName.setValue('');
    component.saveProfile();

    expect(component.fullName.invalid).toBe(true);

    expect(profileService.updateProfile)
      .not.toHaveBeenCalled();
  });

  it('should reject a whitespace-only full name', () => {
    createComponent();

    component.fullName.setValue('   ');
    component.saveProfile();

    expect(component.fullName.invalid).toBe(true);

    expect(profileService.updateProfile)
      .not.toHaveBeenCalled();
  });

  it('should reject an invalid phone number', () => {
    createComponent();

    component.phoneNumber.setValue('12345');
    component.saveProfile();

    expect(component.phoneNumber.invalid).toBe(true);

    expect(profileService.updateProfile)
      .not.toHaveBeenCalled();
  });

  it.each([
    '0791234567',
    '+962791234567',
    '079-123-4567',
  ])('should accept the phone format %s', (phone) => {
    createComponent();

    component.phoneNumber.setValue(phone);

    expect(component.phoneNumber.valid).toBe(true);
  });

  it('should reject a name longer than 150 characters', () => {
    createComponent();

    component.fullName.setValue('a'.repeat(151));

    expect(component.fullName.hasError('maxlength'))
      .toBe(true);
  });

  it('should not send requests for unchanged values', () => {
    createComponent();

    component.saveProfile();

    expect(profileService.updateProfile)
      .not.toHaveBeenCalled();
  });

  it('should restore the original form on cancel', () => {
    createComponent();

    component.fullName.setValue('Changed User');
    component.phoneNumber.setValue('0781234567');

    component.resetForm();

    expect(component.profileForm.getRawValue())
      .toEqual({
        fullName: profile.fullName,
        phoneNumber: profile.phoneNumber,
      });

    expect(component.profileForm.pristine)
      .toBe(true);
  });

  it('should display a profile loading error', () => {
    profileService.getProfile.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({
          status: 500,
        }),
      ),
    );

    createComponent();

    expect(component.loadError()).toBeTruthy();
    expect(component.profile()).toBeNull();
    expect(component.loading()).toBe(false);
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

    expect(component.profile()).toEqual(profile);
    expect(component.loadError()).toBe('');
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

    component.phoneNumber.setValue('0781234567');
    component.saveProfile();

    expect(component.phoneNumber.getError('server'))
      .toBe('Invalid phone number.');

    expect(component.phoneNumber.touched).toBe(true);
    expect(component.saveError()).toBeTruthy();
    expect(component.saving()).toBe(false);

    expect(component.profile()).toEqual(profile);
  });

  it('should preserve profile data when saving fails', () => {
    createComponent();

    profileService.updateProfile.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({
          status: 500,
        }),
      ),
    );

    component.fullName.setValue('Changed User');
    component.saveProfile();

    expect(component.profile()).toEqual(profile);

    expect(component.fullName.value)
      .toBe('Changed User');

    expect(component.saveError()).toBeTruthy();
    expect(component.saving()).toBe(false);

    expect(toastService.showSuccess)
      .not.toHaveBeenCalled();
  });

  it('should prevent duplicate update requests', () => {
    createComponent();

    const response = new Subject<ProfileResponse>();

    profileService.updateProfile.mockReturnValue(
      response.asObservable(),
    );

    component.fullName.setValue('Updated User');

    component.saveProfile();
    component.saveProfile();

    expect(profileService.updateProfile)
      .toHaveBeenCalledTimes(1);

    expect(component.saving()).toBe(true);

    response.next({
      ...profile,
      fullName: 'Updated User',
    });

    response.complete();

    expect(component.saving()).toBe(false);
  });
});