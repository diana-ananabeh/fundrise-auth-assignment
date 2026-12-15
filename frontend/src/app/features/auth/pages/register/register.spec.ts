
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import { provideRouter } from '@angular/router';

import { Register } from './register';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;

  const validForm = {
    fullName: 'Test Backer',
    email: 'test@example.com',
    phoneNumber: '0791234567',
    password: 'Test@12345',
    confirmPassword: 'Test@12345',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;

    await fixture.whenStable();
  });

  // ==========================================
  // Component and form foundation
  // ==========================================

  it('should create the register component', () => {
    expect(component).toBeTruthy();
  });

  it('should display the registration heading', () => {
    const heading =
      fixture.nativeElement.querySelector('h1');

    expect(heading.textContent)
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

  it('should disable submission before API integration', () => {
    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        'button[type="submit"]'
      );

    expect(button.disabled).toBe(true);
  });

  it('should provide a link to the login page', () => {
    const link: HTMLAnchorElement =
      fixture.nativeElement.querySelector('.login-link a');

    expect(link.getAttribute('href')).toBe('/login');
  });

  // ==========================================
  // Full name validation
  // ==========================================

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

  // ==========================================
  // Email validation
  // ==========================================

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

  // ==========================================
  // Phone number validation
  // ==========================================

  it.each([
    '0791234567',
    '+962791234567',
    '079-123-4567',
  ])('should accept phone number %s', (phone) => {
    const control =
      component.registerForm.controls.phoneNumber;

    control.setValue(phone);

    expect(control.valid).toBe(true);
  });

  it.each([
    '079123',
    '1234567890',
    '079ABC4567',
    '079 123 4567',
  ])('should reject phone number %s', (phone) => {
    const control =
      component.registerForm.controls.phoneNumber;

    control.setValue(phone);

    expect(control.hasError('pattern')).toBe(true);
  });

  // ==========================================
  // Password validation
  // ==========================================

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

  // ==========================================
  // Password confirmation and overall validity
  // ==========================================

  it('should reject mismatched passwords', () => {
    component.registerForm.setValue({
      ...validForm,
      confirmPassword: 'Different123',
    });

    expect(
      component.registerForm.hasError('passwordMismatch')
    ).toBe(true);

    expect(component.registerForm.invalid).toBe(true);
  });

  it('should accept a fully valid registration form', () => {
    component.registerForm.setValue(validForm);

    expect(component.registerForm.valid).toBe(true);

    expect(
      component.registerForm.hasError('passwordMismatch')
    ).toBe(false);
  });
});
