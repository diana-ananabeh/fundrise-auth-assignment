import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '../../../../../environments/environment';
import { ToastService } from '../../../../core/toast/toast.service';
import { JobsComponent } from './jobs.component';

describe('JobsComponent', () => {
  let fixture: ComponentFixture<JobsComponent>;
  let component: JobsComponent;
  let httpMock: HttpTestingController;
  let toast: ToastService;

  const apiUrl = `${environment.apiUrl}/admin/jobs`;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JobsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(JobsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    toast = TestBed.inject(ToastService);

    vi.spyOn(toast, 'showInfo');
    vi.spyOn(toast, 'showError');

    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  it('should render the three jobs', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Close ended campaigns');
    expect(text).toContain('Ending-soon notifications');
    expect(text).toContain('Cleanup pending pledges');
    expect(text).toContain('close-ended-campaigns');
    expect(text).toContain('ending-soon');
    expect(text).toContain('cleanup-pending-pledges');
  });

  it('should set runningJobId, show spinner state, and toast queued message on 202', () => {
    const buttons = fixture.nativeElement.querySelectorAll(
      'button.btn-primary',
    ) as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(3);

    buttons[0].click();
    fixture.detectChanges();

    expect(component.runningJobId()).toBe('close-ended-campaigns');
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[0].textContent).toContain('Queuing');

    const req = httpMock.expectOne(
      `${apiUrl}/close-ended-campaigns/trigger`,
    );
    expect(req.request.method).toBe('POST');

    req.flush(
      {
        jobId: 'close-ended-campaigns',
        message: 'Job queued. Check the console log or /hangfire.',
      },
      { status: 202, statusText: 'Accepted' },
    );
    fixture.detectChanges();

    expect(component.runningJobId()).toBeNull();
    expect(toast.showInfo).toHaveBeenCalledWith(
      'Job queued. Check the console log or /hangfire.',
    );
    expect(toast.showError).not.toHaveBeenCalled();
  });

  it('should disable all trigger buttons while any job is running', () => {
    const buttons = fixture.nativeElement.querySelectorAll(
      'button.btn-primary',
    ) as NodeListOf<HTMLButtonElement>;

    buttons[1].click();
    fixture.detectChanges();

    expect(component.runningJobId()).toBe('ending-soon');
    buttons.forEach((btn) => expect(btn.disabled).toBe(true));

    const req = httpMock.expectOne(`${apiUrl}/ending-soon/trigger`);
    req.flush(
      { jobId: 'ending-soon', message: 'Job queued.' },
      { status: 202, statusText: 'Accepted' },
    );
    fixture.detectChanges();

    buttons.forEach((btn) => expect(btn.disabled).toBe(false));
  });

  it('should show error toast and clear running state on failure', () => {
    const buttons = fixture.nativeElement.querySelectorAll(
      'button.btn-primary',
    ) as NodeListOf<HTMLButtonElement>;

    buttons[2].click();
    fixture.detectChanges();

    const req = httpMock.expectOne(
      `${apiUrl}/cleanup-pending-pledges/trigger`,
    );
    req.flush(
      { detail: "Unknown job 'cleanup-pending-pledges'." },
      { status: 404, statusText: 'Not Found' },
    );
    fixture.detectChanges();

    expect(component.runningJobId()).toBeNull();
    expect(toast.showError).toHaveBeenCalled();
    expect(toast.showInfo).not.toHaveBeenCalled();
  });
});
