import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { PaypalCancel } from './paypal-cancel';
import { PledgesService } from '../../services/pledges.service';

describe('PaypalCancel', () => {
  const service = {
    capturePayment: vi.fn(),
    createPledge: vi.fn(),
    getMyPledges: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    await TestBed.configureTestingModule({
      imports: [PaypalCancel],
      providers: [
        provideRouter([]),
        { provide: PledgesService, useValue: service },
      ],
    }).compileComponents();
  });

  it('should display cancellation information', () => {
    const fixture = TestBed.createComponent(PaypalCancel);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Checkout cancelled');
    expect(fixture.nativeElement.textContent).toContain('24 hours');
    expect(fixture.nativeElement.textContent).toContain('pending');
  });

  it('should not make any payment or pledge requests', () => {
    const fixture = TestBed.createComponent(PaypalCancel);
    fixture.detectChanges();

    expect(service.capturePayment).not.toHaveBeenCalled();
    expect(service.createPledge).not.toHaveBeenCalled();
    expect(service.getMyPledges).not.toHaveBeenCalled();
  });

  it('should provide navigation back to the application', () => {
    const fixture = TestBed.createComponent(PaypalCancel);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('a[href="/my-pledges"]'),
    ).toBeTruthy();

    expect(
      fixture.nativeElement.querySelector('a[href="/campaigns"]'),
    ).toBeTruthy();
  });
});
