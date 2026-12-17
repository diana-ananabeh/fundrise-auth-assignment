import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, Subject, throwError, NEVER } from 'rxjs';
import { vi } from 'vitest';

import { PaypalReturn } from './paypal-return';
import { PledgesService } from '../../services/pledges.service';
import type { CapturePaymentResponse } from '../../../../core/models/pledge.models';

describe('PaypalReturn', () => {
  const service = {
    capturePayment: vi.fn(),
  };

  const paid: CapturePaymentResponse = {
    pledgeId: 1,
    gatewayReference: 'ORDER123',
    captureId: 'CAPTURE123',
    amount: 50,
    status: 'Paid',
    paidAt: '2026-12-17T10:00:00Z',
  };

  const route = {
    snapshot: {
      queryParamMap: convertToParamMap({ token: 'ORDER123' }),
    },
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    route.snapshot.queryParamMap = convertToParamMap({
      token: 'ORDER123',
    });
    service.capturePayment.mockReturnValue(of(paid));

    await TestBed.configureTestingModule({
      imports: [PaypalReturn],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: route },
        { provide: PledgesService, useValue: service },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function create() {
    const fixture = TestBed.createComponent(PaypalReturn);
    fixture.detectChanges();
    return fixture;
  }

  it('should confirm a paid pledge', () => {
    const fixture = create();

    expect(fixture.componentInstance.state()).toBe('success');
    expect(fixture.componentInstance.payment()).toEqual(paid);
    expect(fixture.nativeElement.textContent).toContain('Payment successful');
    expect(fixture.nativeElement.textContent).toContain('$50.00');
    expect(service.capturePayment).toHaveBeenCalledWith('ORDER123');
  });

  it('should provide a My Pledges link', () => {
    const fixture = create();

    expect(
      fixture.nativeElement.querySelector('a[href="/my-pledges"]'),
    ).toBeTruthy();
  });

  it('should show loading and capture only once per visit', () => {
    const pending = new Subject<CapturePaymentResponse>();
    service.capturePayment.mockReturnValue(pending);

    const fixture = create();

    expect(fixture.componentInstance.state()).toBe('loading');

    fixture.detectChanges();
    fixture.detectChanges();

    expect(service.capturePayment).toHaveBeenCalledTimes(1);

    pending.next(paid);
    pending.complete();

    fixture.detectChanges();

    expect(fixture.componentInstance.state()).toBe('success');
    expect(service.capturePayment).toHaveBeenCalledTimes(1);
  });

  it.each([
    {},
    { token: '' },
    { token: ' ' },
    { token: '../invalid' },
    { token: 'a/b' },
    { token: ['ORDER123', 'ORDER456'] },
    { token: 'A'.repeat(65) },
  ])('should reject invalid query parameters %j', (params) => {
    route.snapshot.queryParamMap = convertToParamMap(params);

    const fixture = create();

    expect(fixture.componentInstance.state()).toBe('invalid');
    expect(service.capturePayment).not.toHaveBeenCalled();
  });

  it('should use token and ignore PayerID', () => {
    route.snapshot.queryParamMap = convertToParamMap({
      token: 'ORDER123',
      PayerID: 'PAYER456',
    });

    create();

    expect(service.capturePayment).toHaveBeenCalledExactlyOnceWith('ORDER123');
  });

  it.each([
    ['Failed', 'failed'],
    ['Refunded', 'failed'],
    ['Pending', 'unknown'],
    ['Unexpected', 'unknown'],
  ])('should handle pledge status %s', (status, expected) => {
    service.capturePayment.mockReturnValue(
      of({ ...paid, status: status as CapturePaymentResponse['status'] }),
    );

    const fixture = create();

    expect(fixture.componentInstance.state()).toBe(expected);
    expect(fixture.nativeElement.textContent).not.toContain('Payment successful');
  });

  it('should reject a mismatched gateway reference', () => {
    service.capturePayment.mockReturnValue(
      of({ ...paid, gatewayReference: 'OTHER123' }),
    );

    const fixture = create();

    expect(fixture.componentInstance.state()).toBe('unknown');
  });

  it.each([
    [400, 'failed'],
    [401, 'loading'],
    [403, 'invalid'],
    [404, 'invalid'],
    [409, 'unknown'],
    [500, 'unknown'],
    [502, 'unknown'],
    [0, 'unknown'],
  ])('should handle HTTP status %s without retry', (status, expected) => {
    service.capturePayment.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status })),
    );

    const fixture = create();

    expect(fixture.componentInstance.state()).toBe(expected);
    expect(service.capturePayment).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).not.toContain('Payment successful');
  });

  it('should handle timeout without retrying capture', () => {
    vi.useFakeTimers();
    service.capturePayment.mockReturnValue(NEVER);

    const fixture = create();

    expect(fixture.componentInstance.state()).toBe('loading');

    vi.advanceTimersByTime(60001);

    expect(fixture.componentInstance.state()).toBe('unknown');
    expect(service.capturePayment).toHaveBeenCalledTimes(1);

    fixture.destroy();
  });

  it('should unsubscribe when leaving the page', () => {
    const pending = new Subject<CapturePaymentResponse>();
    service.capturePayment.mockReturnValue(pending);

    const fixture = create();

    expect(pending.observed).toBe(true);

    fixture.destroy();

    expect(pending.observed).toBe(false);
  });
});
