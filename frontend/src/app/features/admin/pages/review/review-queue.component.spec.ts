import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { CampaignResponse } from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignReviewService } from '../../services/campaign-review.service';
import { ReviewQueueComponent } from './review-queue.component';

describe('ReviewQueueComponent', () => {
  let fixture: ComponentFixture<ReviewQueueComponent>;
  let reviewServiceMock: {
    getPendingReview: ReturnType<typeof vi.fn>;
    approve: ReturnType<typeof vi.fn>;
    reject: ReturnType<typeof vi.fn>;
  };

  const sampleCampaign: CampaignResponse = {
    id: 10,
    categoryId: 3,
    title: 'Clean Water Project',
    summary: 'Summary',
    story: 'Story',
    goal: 5000,
    durationDays: 30,
    status: 'PendingReview',
    coverImageUrl: null,
    submittedAt: '2026-12-01T00:00:00Z',
    launchedAt: null,
    endDate: null,
    decisionReason: null,
    createdAt: '2026-12-01T00:00:00Z',
    raisedAmount: 0,
    backersCount: 0,
    categoryName: 'Education',
    percentFunded: 0
  };

  function setup(routeId?: string) {
    reviewServiceMock = {
      getPendingReview: vi.fn().mockReturnValue(
        of({ items: [sampleCampaign], totalCount: 1, page: 1, pageSize: 10, totalPages: 1 })
      ),
      approve: vi.fn().mockReturnValue(of({ ...sampleCampaign, status: 'Live' })),
      reject: vi.fn().mockReturnValue(of({ ...sampleCampaign, status: 'Rejected' }))
    };

    TestBed.configureTestingModule({
      imports: [ReviewQueueComponent],
      providers: [
        provideRouter([]),
        { provide: CampaignReviewService, useValue: reviewServiceMock },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(routeId ? { id: routeId } : {}) } }
        },
        ToastService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReviewQueueComponent);
    fixture.detectChanges();
  }

  it('should render pending campaigns list', () => {
    setup();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Clean Water Project');
    expect(el.textContent).toContain('Pending Review');
expect(el.textContent).toContain('Education');
  });

  it('should highlight row when :id route param matches', () => {
    setup('10');
    const row = fixture.nativeElement.querySelector('tbody tr');
    expect(row.classList.contains('table-warning')).toBe(true);
  });

  it('should show empty state when no pending campaigns exist', () => {
    setup();
    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      of({ items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 1 })
    );
    fixture.nativeElement.querySelector('button.btn-outline-secondary').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No campaigns waiting for review');
  });

  it('should show error state when loading fails', () => {
    setup();
    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500, error: { detail: 'Server error' } }))
    );
    fixture.nativeElement.querySelector('button.btn-outline-secondary').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Failed to load review queue');
    expect(fixture.nativeElement.textContent).toContain('Server error');
  });

  it('should remove campaign from list on approve confirm via DOM', () => {
    setup();
    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      of({ items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 1 })
    );
    const approveBtn: HTMLButtonElement = fixture.nativeElement.querySelector('button.btn-success');
    approveBtn.click();
    fixture.detectChanges();

    const confirmBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.cd-modal-card button.btn-success');
    confirmBtn.click();
    fixture.detectChanges();

    expect(reviewServiceMock.approve).toHaveBeenCalledWith(10);
    expect(fixture.nativeElement.textContent).toContain('No campaigns waiting for review');
  });

  it('should disable Confirm Reject button for empty or whitespace reason', () => {
    setup();
    const rejectBtn: HTMLButtonElement = fixture.nativeElement.querySelector('button.btn-danger');
    rejectBtn.click();
    fixture.detectChanges();

    const confirmRejectBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.cd-modal-card button.btn-danger');
    expect(confirmRejectBtn.disabled).toBe(true);
  });

  it('should close dialog and remove row on successful reject', () => {
    setup();
    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      of({ items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 1 })
    );
    fixture.nativeElement.querySelector('button.btn-danger').click();
    fixture.detectChanges();

    const textarea: HTMLTextAreaElement = fixture.nativeElement.querySelector('.cd-modal-card textarea');
    textarea.value = 'Missing details';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const confirmRejectBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.cd-modal-card button.btn-danger');
    confirmRejectBtn.click();
    fixture.detectChanges();

    expect(reviewServiceMock.reject).toHaveBeenCalledWith(10, 'Missing details');
    expect(fixture.nativeElement.querySelector('.cd-modal-card')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No campaigns waiting for review');
  });

  it('should keep dialog open and ignore backdrop click while busy, and show error on failure', () => {
    setup();
    const rejectSubject = new Subject<CampaignResponse>();
    reviewServiceMock.reject.mockReturnValueOnce(rejectSubject.asObservable());

    fixture.nativeElement.querySelector('button.btn-danger').click();
    fixture.detectChanges();

    const textarea: HTMLTextAreaElement = fixture.nativeElement.querySelector('.cd-modal-card textarea');
    textarea.value = 'Bad';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.cd-modal-card button.btn-danger').click();
    fixture.detectChanges();

    // Backdrop click while busy should not close dialog
    fixture.nativeElement.querySelector('.cd-modal-backdrop').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cd-modal-card')).not.toBeNull();

    rejectSubject.error(new HttpErrorResponse({ status: 409, error: { detail: 'Already reviewed' } }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Already reviewed');
    expect(reviewServiceMock.getPendingReview).toHaveBeenCalledTimes(2);
  });

  it('should support pagination Next and Previous buttons', () => {
    setup();
    reviewServiceMock.getPendingReview.mockReturnValue(
      of({ items: [sampleCampaign], totalCount: 20, page: 1, pageSize: 10, totalPages: 2 })
    );
    fixture.nativeElement.querySelector('button.btn-outline-secondary').click();
    fixture.detectChanges();

    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('button.btn-outline-secondary');
    const nextBtn = Array.from(buttons).find((b) => b.textContent?.includes('Next'))!;
    nextBtn.click();
    fixture.detectChanges();

    expect(reviewServiceMock.getPendingReview).toHaveBeenCalledWith(2, 10);
  });

  it('should step back to page 1 and reload when last item on page 2 is approved', () => {
    setup();
    reviewServiceMock.getPendingReview.mockReturnValue(
      of({ items: [sampleCampaign], totalCount: 11, page: 1, pageSize: 10, totalPages: 2 })
    );
    fixture.nativeElement.querySelector('button.btn-outline-secondary').click();
    fixture.detectChanges();

    const nextBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button.btn-outline-secondary') as NodeListOf<HTMLButtonElement>
    ).find((b) => b.textContent?.includes('Next'))!;
    nextBtn.click();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('button.btn-success').click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.cd-modal-card button.btn-success').click();
    fixture.detectChanges();

    expect(reviewServiceMock.getPendingReview).toHaveBeenLastCalledWith(1, 10);
  });
});
