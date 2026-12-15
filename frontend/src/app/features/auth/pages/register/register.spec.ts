
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';

import { provideRouter } from '@angular/router';

import { Register } from './register';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;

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

  it('should create the register component', () => {
    expect(component).toBeTruthy();
  });

  it('should display the registration heading', () => {
    const heading = fixture.nativeElement.querySelector('h1');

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
});
