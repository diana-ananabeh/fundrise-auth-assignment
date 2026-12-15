import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';
import { vi } from 'vitest';

import { MyPledges } from './my-pledges';
import { PledgesService } from '../../services/pledges.service';
import { ToastService } from '../../../../core/toast/toast.service';
import type { MyPledgeResponse } from '../../../../core/models/pledge.models';

describe('MyPledges', () => {
  let component: MyPledges;
  let fixture: ComponentFixture<MyPledges>;

  const service = {
    getMyPledges: vi.fn(),
    downloadReceipt: vi.fn(),
  };

  const toast = {
    showSuccess: vi.fn(),
  };

  const paidPledge: MyPledgeResponse = {
    pledgeId: 1,
    campaignId: 10,
    campaignTitle: 'Test Campaign',
    amount: 50,
    rewardTitle: 'Basic Reward',
    status: 'Paid',
    createdAt: '2026-12-15T10:00:00Z',
    paidAt: '2026-12-15T10:05:00Z',
    canDownloadReceipt: true,
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    service.getMyPledges.mockReturnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [MyPledges],
      providers: [
        provideRouter([]),
        { provide: PledgesService, useValue: service },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MyPledges);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });

  it('should load current user pledges', () => {
    service.getMyPledges.mockReturnValue(of([paidPledge]));

    fixture.detectChanges();

    expect(component.pledges()).toEqual([paidPledge]);
    expect(component.loading()).toBe(false);
    expect(service.getMyPledges).toHaveBeenCalledTimes(1);
  });

  it('should display the campaign and receipt button', () => {
    service.getMyPledges.mockReturnValue(of([paidPledge]));

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Test Campaign');
    expect(fixture.nativeElement.textContent).toContain('$50.00');
    expect(fixture.nativeElement.querySelector('tbody button')).toBeTruthy();
  });

  it('should display an empty state', () => {
    fixture.detectChanges();

    expect(component.pledges()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No pledges yet');
  });

  it('should display loading state', () => {
    const pending = new Subject<MyPledgeResponse[]>();

    service.getMyPledges.mockReturnValue(pending);

    fixture.detectChanges();

    expect(component.loading()).toBe(true);

    pending.next([paidPledge]);
    pending.complete();

    expect(component.loading()).toBe(false);
  });

  it('should handle API errors', () => {
    service.getMyPledges.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { detail: 'Unable to load pledges.' },
          }),
      ),
    );

    fixture.detectChanges();

    expect(component.error()).toBe('Unable to load pledges.');
    expect(component.loading()).toBe(false);
  });

  it('should retry loading after an error', () => {
    service.getMyPledges.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    fixture.detectChanges();

    service.getMyPledges.mockReturnValue(of([paidPledge]));

    component.loadPledges();

    expect(component.error()).toBe('');
    expect(component.pledges()).toEqual([paidPledge]);
  });

  it('should map all pledge statuses to badge classes', () => {
    expect(component.badgeClass('Pending')).toBe('bg-warning text-dark');
    expect(component.badgeClass('Paid')).toBe('bg-success');
    expect(component.badgeClass('Failed')).toBe('bg-danger');
    expect(component.badgeClass('Refunded')).toBe('bg-info text-dark');
  });

  it('should display refunded pledges', () => {
    service.getMyPledges.mockReturnValue(
      of([
        {
          ...paidPledge,
          status: 'Refunded',
          canDownloadReceipt: false,
        },
      ]),
    );

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Refunded');
    expect(fixture.nativeElement.querySelector('tbody button')).toBeNull();
  });

  it('should prevent unavailable receipt downloads', () => {
    component.downloadReceipt({
      ...paidPledge,
      canDownloadReceipt: false,
    });

    expect(service.downloadReceipt).not.toHaveBeenCalled();
  });

  it('should prevent duplicate receipt requests', () => {
    const pending = new Subject<HttpResponse<Blob>>();

    service.downloadReceipt.mockReturnValue(pending);

    component.downloadReceipt(paidPledge);
    component.downloadReceipt(paidPledge);

    expect(component.downloadingId()).toBe(1);
    expect(service.downloadReceipt).toHaveBeenCalledTimes(1);

    pending.complete();

    expect(component.downloadingId()).toBeNull();
  });

  it('should reject an empty receipt', () => {
    service.downloadReceipt.mockReturnValue(
      of(
        new HttpResponse({
          body: new Blob([], { type: 'application/pdf' }),
        }),
      ),
    );

    component.downloadReceipt(paidPledge);

    expect(component.downloadError()).toBe('The receipt file is empty.');
    expect(component.downloadingId()).toBeNull();
  });

  it('should reject an invalid receipt format', () => {
    service.downloadReceipt.mockReturnValue(
      of(
        new HttpResponse({
          body: new Blob(['invalid'], { type: 'text/html' }),
        }),
      ),
    );

    component.downloadReceipt(paidPledge);

    expect(component.downloadError()).toBe('Invalid receipt file format.');
  });

  it('should handle receipt access errors', async () => {
    service.downloadReceipt.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: { detail: 'Access denied.' },
          }),
      ),
    );

    fixture.detectChanges();

    component.downloadReceipt(paidPledge);

    await fixture.whenStable();

    await vi.waitFor(() => {
      expect(component.downloadError()).toBe('Access denied.');
      expect(component.downloadingId()).toBeNull();
    });
  });

  it('should parse Blob ProblemDetails when receipt download fails', async () => {
    const body = JSON.stringify({
      title: 'Resource not found',
      status: 404,
      detail: 'Pledge not found.',
    });

    const blob = new Blob([body], {
      type: 'application/problem+json',
    });

    service.downloadReceipt.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: blob,
          }),
      ),
    );

    fixture.detectChanges();

    component.downloadReceipt(paidPledge);

    await fixture.whenStable();

    await vi.waitFor(() => {
      expect(component.downloadError()).toBe('Pledge not found.');
      expect(component.downloadingId()).toBeNull();
    });
  });

  it('should download a PDF and revoke its object URL', () => {
    vi.useFakeTimers();

    const blob = new Blob(['%PDF-1.7'], {
      type: 'application/pdf',
    });

    const createUrl = vi.fn().mockReturnValue('blob:receipt-test');
    const revokeUrl = vi.fn();

    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = createUrl;
        static override revokeObjectURL = revokeUrl;
      },
    );

    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('receipt-test.pdf');
      expect(this.href).toBe('blob:receipt-test');
      expect(document.body.contains(this)).toBe(true);
    });

    try {
      service.downloadReceipt.mockReturnValue(
        of(
          new HttpResponse({
            body: blob,
            headers: new HttpHeaders({
              'Content-Disposition': 'attachment; filename="receipt-test.pdf"',
            }),
          }),
        ),
      );

      component.downloadReceipt(paidPledge);

      expect(createUrl).toHaveBeenCalledWith(blob);
      expect(click).toHaveBeenCalledTimes(1);
      expect(toast.showSuccess).toHaveBeenCalledWith('Receipt ready.');
      expect(component.downloadError()).toBe('');
      expect(component.downloadingId()).toBeNull();

      expect(revokeUrl).not.toHaveBeenCalled();

      vi.advanceTimersByTime(999);

      expect(revokeUrl).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);

      expect(revokeUrl).toHaveBeenCalledWith('blob:receipt-test');
      expect(revokeUrl).toHaveBeenCalledTimes(1);
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it.each([
    [null, 'receipt-1.pdf'],
    ['attachment; filename="my receipt.pdf"', 'my receipt.pdf'],
    ["attachment; filename*=UTF-8''my%20receipt.pdf", 'my receipt.pdf'],
    ["attachment; filename*=UTF-8'en'my%20receipt.pdf", 'my receipt.pdf'],
    ['attachment; filename="../../receipt.pdf"', '_.._receipt.pdf'],
    ['attachment; filename="malicious.exe"', 'receipt-1.pdf'],
    ["attachment; filename*=UTF-8''%ZZ.pdf", 'receipt-1.pdf'],
    ['attachment; filename="  ..hidden.pdf"', 'hidden.pdf'],
    [`attachment; filename="${'a'.repeat(400)}.pdf"`, `${'a'.repeat(120)}.pdf`],
  ])('should sanitize filename %s', (header, expected) => {
    expect(component['getFileName'](header, 1)).toBe(expected);
  });

  it.each([
    [403, 'You do not have permission to download this file.'],
    [404, 'The requested file was not found.'],
    [500, 'A server error occurred while downloading the file.'],
  ])('should handle invalid Blob errors with status %s', async (status, message) => {
    service.downloadReceipt.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status,
            error: new Blob(['Invalid JSON']),
          }),
      ),
    );

    fixture.detectChanges();

    component.downloadReceipt(paidPledge);

    expect(component.downloadingId()).toBe(1);

    await fixture.whenStable();

    await vi.waitFor(() => {
      expect(component.downloadError()).toBe(message);
      expect(component.downloadingId()).toBeNull();
    });
  });

  it.each([
    ['Pending', 'bg-warning text-dark'],
    ['Paid', 'bg-success'],
    ['Failed', 'bg-danger'],
    ['Refunded', 'bg-info text-dark'],
  ] as const)('should render the %s status badge', (status, classes) => {
    service.getMyPledges.mockReturnValue(
      of([
        {
          ...paidPledge,
          status,
          canDownloadReceipt: status === 'Paid',
        },
      ]),
    );

    fixture.detectChanges();

    const badge: HTMLElement = fixture.nativeElement.querySelector('tbody .badge');

    expect(badge).toBeTruthy();
    expect(badge.textContent?.trim()).toBe(status);

    for (const className of classes.split(' ')) {
      expect(badge.classList.contains(className)).toBe(true);
    }
  });

  it('should render the campaign details link', () => {
    service.getMyPledges.mockReturnValue(of([paidPledge]));

    fixture.detectChanges();

    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.campaign-link');

    expect(link.textContent?.trim()).toBe('Test Campaign');
    expect(link.getAttribute('href')).toBe('/campaigns/10');
  });

  it('should display No reward when reward title is missing', () => {
    service.getMyPledges.mockReturnValue(
      of([
        {
          ...paidPledge,
          rewardTitle: null,
        },
      ]),
    );

    fixture.detectChanges();

    const row: HTMLTableRowElement = fixture.nativeElement.querySelector('tbody tr');

    expect(row.cells[2].textContent?.trim()).toBe('No reward');
  });

  it('should reload pledges when the retry button is clicked', () => {
    service.getMyPledges.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );

    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      'app-state-message button',
    );

    expect(button).toBeTruthy();

    service.getMyPledges.mockReturnValue(of([paidPledge]));

    button.click();

    fixture.detectChanges();

    expect(service.getMyPledges).toHaveBeenCalledTimes(2);
    expect(component.error()).toBe('');
    expect(component.pledges()).toEqual([paidPledge]);
    expect(fixture.nativeElement.textContent).toContain('Test Campaign');
  });

  it('should keep the active row busy until Blob error parsing completes', async () => {
    service.getMyPledges.mockReturnValue(of([paidPledge]));

    const blob = new Blob(['Invalid JSON']);

    let resolveText!: (value: string) => void;

    vi.spyOn(blob, 'text').mockReturnValue(
      new Promise<string>((resolve) => {
        resolveText = resolve;
      }),
    );

    service.downloadReceipt.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: blob,
          }),
      ),
    );

    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('tbody button');

    button.click();

    fixture.detectChanges();

    const row: HTMLTableRowElement = fixture.nativeElement.querySelector('tbody tr');

    expect(component.downloadingId()).toBe(1);
    expect(row.getAttribute('aria-busy')).toBe('true');
    expect(button.disabled).toBe(true);

    resolveText(JSON.stringify({ detail: 'Access denied.' }));

    await vi.waitFor(() => {
      expect(component.downloadError()).toBe('Access denied.');
      expect(component.downloadingId()).toBeNull();
    });

    fixture.detectChanges();

    expect(row.getAttribute('aria-busy')).toBe('false');
    expect(button.disabled).toBe(false);

    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain(
      'Access denied.',
    );
  });

  it('should display a friendly network error message', async () => {
    service.downloadReceipt.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 0,
            statusText: 'Unknown Error',
            error: new ProgressEvent('error'),
          }),
      ),
    );

    fixture.detectChanges();

    component.downloadReceipt(paidPledge);

    await vi.waitFor(() => {
      expect(component.downloadError()).toBe('Unable to connect to the server.');
      expect(component.downloadingId()).toBeNull();
    });
  });

  it('should use a fallback badge for unknown API statuses', () => {
    expect(component.badgeClass('Cancelled' as MyPledgeResponse['status'])).toBe('bg-secondary');
  });
});
