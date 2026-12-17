import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

import { Register } from './register';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { environment } from '../../../../../environments/environment';
import type { RegisterResponse } from '../../../../core/models/auth.models';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;
  let httpMock: HttpTestingController;
  let auth: AuthService;
  let router: Router;

  const toast = { showSuccess: vi.fn() };
  const endpoint = `${environment.apiUrl}/auth/register`;
  const validForm = {
    fullName: 'Test Backer',
    email: 'test@example.com',
    phoneNumber: '0791234567',
    password: 'Test@12345',
    confirmPassword: 'Test@12345',
  };
  const response: RegisterResponse = {
    id: 42,
    fullName: validForm.fullName,
    email: validForm.email,
    phoneNumber: validForm.phoneNumber,
    role: 'Backer',
    createdAt: '2026-12-16T00:00:00Z',
  };

  beforeEach(async () => {
    localStorage.removeItem('fundrise_session');
    toast.showSuccess.mockClear();

    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
    fixture.destroy();
    vi.restoreAllMocks();
    localStorage.removeItem('fundrise_session');
  });

  function submitButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button[type="submit"]');
  }

  function fillForm(): void {
    component.registerForm.setValue(validForm);
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
  }

  // Component and form foundation (6 tests)
  it('should create the register component', () => {
    expect(component).toBeTruthy();
  });

  it('should display the registration heading', () => {
    expect(fixture.nativeElement.querySelector('h1').textContent)
      .toContain('Create Your Account');
  });

  it('should initialize all registration fields as empty', () => {
    expect(component.registerForm.getRawValue()).toEqual({
      fullName: '',
      email: '',
      phoneNumber: '',
      password: '',
      confirmPassword: '',
    });
  });

  it('should initialize the form as invalid', () => {
    expect(component.registerForm.invalid).toBe(true);
  });

  it('should disable submission when the form is invalid', () => {
    expect(submitButton().disabled).toBe(true);
  });

  it('should provide a link to the login page', () => {
    expect(fixture.nativeElement.querySelector('.login-link a')
      .getAttribute('href')).toBe('/login');
  });

  // Full name validation (4 tests)
  it('should reject an empty full name', () => {
    const control = component.registerForm.controls.fullName;
    control.setValue('');
    expect(control.hasError('required')).toBe(true);
  });

  it('should reject a whitespace-only full name', () => {
    const control = component.registerForm.controls.fullName;
    control.setValue('   ');
    expect(control.hasError('required')).toBe(true);
  });

  it('should accept a full name of 150 characters', () => {
    const control = component.registerForm.controls.fullName;
    control.setValue('a'.repeat(150));
    expect(control.valid).toBe(true);
  });

  it('should reject a full name longer than 150 characters', () => {
    const control = component.registerForm.controls.fullName;
    control.setValue('a'.repeat(151));
    expect(control.hasError('maxlength')).toBe(true);
  });

  // Email validation (3 tests)
  it('should reject an invalid email address', () => {
    const control = component.registerForm.controls.email;
    control.setValue('invalid-email');
    expect(control.hasError('email')).toBe(true);
  });

  it('should accept a valid email address', () => {
    const control = component.registerForm.controls.email;
    control.setValue('test@example.com');
    expect(control.valid).toBe(true);
  });

  it('should reject an email longer than 256 characters', () => {
    const control = component.registerForm.controls.email;
    control.setValue('a'.repeat(257) + '@example.com');
    expect(control.hasError('maxlength')).toBe(true);
  });

  // Phone number validation (7 tests)
  it.each([
    '0791234567',
    '+962791234567',
    '079-123-4567',
  ])('should accept phone number %s', (phone) => {
    const control = component.registerForm.controls.phoneNumber;
    control.setValue(phone);
    expect(control.valid).toBe(true);
  });

  it.each([
    '079123',
    '1234567890',
    '079ABC4567',
    '079 123 4567',
  ])('should reject phone number %s', (phone) => {
    const control = component.registerForm.controls.phoneNumber;
    control.setValue(phone);
    expect(control.hasError('pattern')).toBe(true);
  });

  // Password validation (7 tests)
  it('should reject passwords shorter than 8 characters', () => {
    const control = component.registerForm.controls.password;
    control.setValue('abc123');
    expect(control.hasError('minlength')).toBe(true);
  });

  it('should reject a whitespace-only password', () => {
    const control = component.registerForm.controls.password;
    control.setValue('        ');
    expect(control.hasError('required')).toBe(true);
  });

  it('should accept a password containing exactly 72 bytes', () => {
    const control = component.registerForm.controls.password;
    control.setValue('a'.repeat(72));
    expect(control.valid).toBe(true);
  });

  it('should reject a password exceeding 72 bytes', () => {
    const control = component.registerForm.controls.password;
    control.setValue('a'.repeat(73));
    expect(control.hasError('maxBytes')).toBe(true);
  });

  it('should accept 36 Arabic letters within 72 bytes', () => {
    const control = component.registerForm.controls.password;
    control.setValue('ا'.repeat(36));
    expect(control.valid).toBe(true);
  });

  it('should reject 37 Arabic letters exceeding 72 bytes', () => {
    const control = component.registerForm.controls.password;
    control.setValue('ا'.repeat(37));
    expect(control.hasError('maxBytes')).toBe(true);
  });

  it('should reject 19 emojis exceeding 72 bytes', () => {
    const control = component.registerForm.controls.password;
    control.setValue('😀'.repeat(19));
    expect(control.hasError('maxBytes')).toBe(true);
  });

  // Password confirmation and overall validity (2 tests)
  it('should reject mismatched passwords', () => {
    component.registerForm.setValue({
      ...validForm,
      confirmPassword: 'Different123',
    });
    expect(component.registerForm.hasError('passwordMismatch')).toBe(true);
    expect(component.registerForm.invalid).toBe(true);
  });

  it('should accept a fully valid registration form', () => {
    component.registerForm.setValue(validForm);
    expect(component.registerForm.valid).toBe(true);
    expect(component.registerForm.hasError('passwordMismatch')).toBe(false);
  });

  // Registration API integration (10 tests)
  it('should not send a request for an invalid form', () => {
    component.onSubmit();
    httpMock.expectNone(endpoint);
    expect(component.registerForm.touched).toBe(true);
    expect(component.isSubmitting()).toBe(false);
  });

  it('should enable the submit button for a valid form', () => {
    fillForm();
    expect(submitButton().disabled).toBe(false);
  });

  it('should submit only the four API fields without modifying the password', () => {
    const password = ' Test@12345 ';
    component.registerForm.setValue({
      ...validForm,
      fullName: ' Test Backer ',
      password,
      confirmPassword: password,
    });
    component.onSubmit();
    const request = httpMock.expectOne(endpoint);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      fullName: validForm.fullName,
      email: validForm.email,
      phoneNumber: validForm.phoneNumber,
      password,
    });
    request.flush(response, { status: 201, statusText: 'Created' });
  });

  it('should prevent duplicate requests and disable submission while loading', () => {
    fillForm();
    component.onSubmit();
    component.onSubmit();
    fixture.detectChanges();
    expect(component.isSubmitting()).toBe(true);
    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent).toContain('Creating Account');
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#email');
    expect(input.readOnly).toBe(true);
    const request = httpMock.expectOne(endpoint);
    request.flush(response, { status: 201, statusText: 'Created' });
    expect(component.isSubmitting()).toBe(false);
  });

  it('should clear the form, notify success and redirect without logging in', () => {
    fillForm();
    submitButton().click();
    httpMock.expectOne(endpoint).flush(response, {
      status: 201,
      statusText: 'Created',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
    expect(toast.showSuccess).toHaveBeenCalledWith(
      'Registration successful. Please sign in.'
    );
    expect(component.registerForm.getRawValue()).toEqual({
      fullName: '', email: '', phoneNumber: '', password: '', confirmPassword: '',
    });
    expect(component.isSubmitting()).toBe(false);
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.session()).toBeNull();
    expect(auth.token()).toBeNull();
    expect(localStorage.getItem('fundrise_session')).toBeNull();
    httpMock.expectNone(`${environment.apiUrl}/auth/login`);
  });

  it('should display a duplicate email error under the email field', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush(
      { detail: 'Email already exists.' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();
    expect(component.registerForm.controls.email.getError('server'))
      .toBe('An account with this email already exists.');
    expect(fixture.nativeElement.querySelector('#email-error').textContent)
      .toContain('An account with this email already exists.');
    expect(component.apiError()).toBe('');
    expect(fixture.nativeElement.querySelector('.register-error')).toBeNull();
    expect(submitButton().disabled).toBe(true);
    expect(component.isSubmitting()).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  it('should allow retry after correcting a duplicate email', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush(
      { detail: 'Email already exists.' },
      { status: 409, statusText: 'Conflict' }
    );
    component.registerForm.controls.email.setValue('another@example.com');
    expect(component.registerForm.valid).toBe(true);
    component.onSubmit();
    const retry = httpMock.expectOne(endpoint);
    expect(retry.request.body.email).toBe('another@example.com');
    expect(component.apiError()).toBe('');
    retry.flush(response, { status: 201, statusText: 'Created' });
  });

  it('should map backend validation errors to the corresponding fields', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush(
      { detail: 'Validation failed.', errors: { PhoneNumber: ['Invalid phone number format.'] } },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();
    expect(component.registerForm.controls.phoneNumber.getError('server'))
      .toBe('Invalid phone number format.');
    expect(fixture.nativeElement.querySelector('#phone-error').textContent)
      .toContain('Invalid phone number format.');
    expect(component.isSubmitting()).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should display a connection error and allow retry', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(component.apiError()).toContain('Unable to connect');
    expect(component.isSubmitting()).toBe(false);
    expect(submitButton().disabled).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should display a friendly server error and reset loading', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush(
      { detail: 'Internal test error' },
      { status: 500, statusText: 'Internal Server Error' }
    );
    expect(component.apiError()).toBe('A server error occurred. Please try again later.');
    expect(component.isSubmitting()).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  // Commit 4: password visibility and error handling
  it('should mask both password fields by default', () => {
    expect(fixture.nativeElement.querySelector('#password').type).toBe('password');
    expect(fixture.nativeElement.querySelector('#confirmPassword').type).toBe('password');
  });

  it('should toggle password visibility independently without submitting', () => {
    fillForm();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('[aria-controls="password"]');
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#password').type).toBe('text');
    expect(fixture.nativeElement.querySelector('#confirmPassword').type).toBe('password');
    expect(button.getAttribute('aria-label')).toBe('Hide password');
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#password').type).toBe('password');
    httpMock.expectNone(endpoint);
    expect(component.registerForm.getRawValue()).toEqual(validForm);
  });

  it('should toggle confirmation visibility independently without submitting', () => {
    fillForm();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('[aria-controls="confirmPassword"]');
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#confirmPassword').type).toBe('text');
    expect(fixture.nativeElement.querySelector('#password').type).toBe('password');
    expect(button.getAttribute('aria-label')).toBe('Hide confirmation password');
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#confirmPassword').type).toBe('password');
    httpMock.expectNone(endpoint);
    expect(component.registerForm.getRawValue()).toEqual(validForm);
  });

  it('should mask both passwords and disable visibility controls during submission', () => {
    fillForm();
    component.togglePassword();
    component.toggleConfirmPassword();
    component.onSubmit();
    fixture.detectChanges();
    expect(component.showPassword()).toBe(false);
    expect(component.showConfirmPassword()).toBe(false);
    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('.password-toggle');
    expect(buttons.length).toBe(2);
    expect(Array.from(buttons).every(button => button.disabled)).toBe(true);
    expect(fixture.nativeElement.querySelector('#password').type).toBe('password');
    expect(fixture.nativeElement.querySelector('#confirmPassword').type).toBe('password');
    component.togglePassword();
    component.toggleConfirmPassword();
    expect(component.showPassword()).toBe(false);
    expect(component.showConfirmPassword()).toBe(false);
    httpMock.expectOne(endpoint).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(Array.from(buttons).every(button => !button.disabled)).toBe(true);
  });

  it('should clear a stale general API error when the user edits the form', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).error(new ProgressEvent('error'));
    expect(component.apiError()).toContain('Unable to connect');
    component.registerForm.controls.fullName.setValue('Corrected Name');
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(component.apiError()).toBe('');
    expect(fixture.nativeElement.querySelector('.register-error')).toBeNull();
  });

  it('should preserve the duplicate email error when an unrelated field changes', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush(
      { detail: 'Email already exists.' },
      { status: 409, statusText: 'Conflict' }
    );
    component.registerForm.controls.fullName.setValue('Corrected Name');
    expect(component.registerForm.controls.email.hasError('server')).toBe(true);
    expect(component.registerForm.invalid).toBe(true);
    component.registerForm.controls.email.setValue('corrected@example.com');
    expect(component.registerForm.controls.email.hasError('server')).toBe(false);
    expect(component.registerForm.valid).toBe(true);
  });

  it.each([502, 503, 504])('should show a safe message for HTTP %s', (status) => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush(
      { detail: 'Internal diagnostic information' },
      { status, statusText: 'Server Error' }
    );
    fixture.detectChanges();
    expect(component.apiError()).toBe('A server error occurred. Please try again later.');
    expect(component.isSubmitting()).toBe(false);
    expect(submitButton().disabled).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
  });
  // ==========================================
  // Commit 5: Final acceptance criteria tests
  // ==========================================

  it('should accept a password of exactly 8 characters', () => {
    const control = component.registerForm.controls.password;

    control.setValue('abcd1234');

    expect(control.valid).toBe(true);
  });

  it('should reject a password of exactly 7 characters', () => {
    const control = component.registerForm.controls.password;

    control.setValue('abc1234');

    expect(control.hasError('minlength')).toBe(true);
  });

  it('should accept 18 emojis within the 72-byte limit', () => {
    const control = component.registerForm.controls.password;

    control.setValue('😀'.repeat(18));

    expect(control.valid).toBe(true);
  });

  it('should reject a phone number with leading whitespace', () => {
    const control =
      component.registerForm.controls.phoneNumber;

    control.setValue(' 0791234567');

    expect(control.hasError('pattern')).toBe(true);
  });

  it('should reject a phone number with trailing whitespace', () => {
    const control =
      component.registerForm.controls.phoneNumber;

    control.setValue('0791234567 ');

    expect(control.hasError('pattern')).toBe(true);
  });

  it('should reject a phone number with a trailing newline', () => {
    const control =
      component.registerForm.controls.phoneNumber;

    control.setValue('0791234567\n');

    expect(control.hasError('pattern')).toBe(true);
  });

  it('should reject an empty confirmation password', () => {
    component.registerForm.setValue({
      ...validForm,
      confirmPassword: '',
    });

    expect(
      component.registerForm.controls.confirmPassword
        .hasError('required')
    ).toBe(true);

    expect(component.registerForm.invalid).toBe(true);
  });

  it('should revalidate confirmation when the original password changes', () => {
    fillForm();

    component.registerForm.controls.password
      .setValue('Different123');

    expect(
      component.registerForm.hasError('passwordMismatch')
    ).toBe(true);

    component.registerForm.controls.confirmPassword
      .setValue('Different123');

    expect(
      component.registerForm.hasError('passwordMismatch')
    ).toBe(false);

    expect(component.registerForm.valid).toBe(true);
  });

  it('should not store authentication data while registration is pending', () => {
    fillForm();

    component.onSubmit();

    expect(component.isSubmitting()).toBe(true);
    expect(auth.session()).toBeNull();
    expect(auth.token()).toBeNull();

    expect(
      localStorage.getItem('fundrise_session')
    ).toBeNull();

    httpMock.expectOne(endpoint).flush(response, {
      status: 201,
      statusText: 'Created',
    });

    expect(
      localStorage.getItem('fundrise_session')
    ).toBeNull();
  });

  it('should not create a session after failed registration', () => {
    fillForm();

    component.onSubmit();

    httpMock.expectOne(endpoint).flush(
      { detail: 'Email already exists.' },
      { status: 409, statusText: 'Conflict' }
    );

    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.session()).toBeNull();
    expect(auth.token()).toBeNull();

    expect(
      localStorage.getItem('fundrise_session')
    ).toBeNull();

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should cancel a pending registration request when destroyed', () => {
    fillForm();

    component.onSubmit();

    const request = httpMock.expectOne(endpoint);

    fixture.destroy();

    expect(request.cancelled).toBe(true);
    expect(component.isSubmitting()).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(toast.showSuccess).not.toHaveBeenCalled();
  });

  // Commit 6: review feedback regression tests
  it('should map a title-only PascalCase validation response without a banner', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush({
      title: 'Validation failed',
      status: 400,
      errors: {
        PhoneNumber: ['Invalid phone number format.'],
        Email: ['Invalid email address.'],
      },
    }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#phone-error').textContent)
      .toContain('Invalid phone number format.');
    expect(fixture.nativeElement.querySelector('#email-error').textContent)
      .toContain('Invalid email address.');
    expect(component.apiError()).toBe('');
    expect(fixture.nativeElement.querySelector('.register-error')).toBeNull();
    expect(component.isSubmitting()).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should show a general validation error when no fields are mapped', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush({ title: 'Validation failed', status: 400 },
      { status: 400, statusText: 'Bad Request' });
    expect(component.apiError()).toBe('Validation failed');
  });

  it('should preserve unmapped errors alongside mapped field errors', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush({
      title: 'Validation failed', status: 400,
      errors: { PhoneNumber: ['Invalid phone number format.'],
        Other: ['Registration is temporarily unavailable.'] },
    }, { status: 400, statusText: 'Bad Request' });
    expect(component.registerForm.controls.phoneNumber.getError('server'))
      .toBe('Invalid phone number format.');
    expect(component.apiError()).toBe('Registration is temporarily unavailable.');
  });

  it.each(['email', 'phoneNumber'] as const)('should normalize %s on blur', field => {
    fillForm();
    const control = component.registerForm.controls[field];
    control.setValue(` ${validForm[field]} `);
    const input: HTMLInputElement = fixture.nativeElement.querySelector(`#${field}`);
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(control.value).toBe(validForm[field]);
    expect(control.valid).toBe(true);
    expect(submitButton().disabled).toBe(false);
  });

  it('should preserve an unchanged duplicate email error on blur', () => {
    fillForm();
    component.onSubmit();
    httpMock.expectOne(endpoint).flush({ detail: 'Email already exists.' },
      { status: 409, statusText: 'Conflict' });
    fixture.nativeElement.querySelector('#email').dispatchEvent(new Event('blur'));
    expect(component.registerForm.controls.email.hasError('server')).toBe(true);
  });

  it('should keep field live regions mounted before and after validation', () => {
    const region = fixture.nativeElement.querySelector('#phone-error');
    expect(region).not.toBeNull();
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent.trim()).toBe('');
    component.registerForm.controls.phoneNumber.setValue('123');
    component.registerForm.controls.phoneNumber.markAsTouched();
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#phone-error')).toBe(region);
    expect(region.textContent).toContain('accepted formats above');
  });

  it('should explain why the initial submit button is disabled', () => {
    const hint = fixture.nativeElement.querySelector('#register-submit-hint');
    expect(submitButton().disabled).toBe(true);
    expect(submitButton().getAttribute('aria-describedby')).toBe(hint.id);
    expect(hint.textContent).toContain('Complete all five fields');
  });

});
