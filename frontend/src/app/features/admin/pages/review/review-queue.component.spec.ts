import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CampaignResponse } from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignReviewService } from '../../services/campaign-review.service';
import { ReviewQueueComponent } from './review-queue.component';

describe('ReviewQueueComponent', () => {
  let fixture: ComponentFixture<ReviewQueueComponent>;
  let component: ReviewQueueComponent;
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
    submittedAt: null,
    launchedAt: null,
    endDate: null,
    decisionReason: null,
    createdAt: '2026-12-01T00:00:00Z'
  };

  beforeEach(async () => {
    reviewServiceMock = {
      getPendingReview: vi.fn().mockReturnValue(
        of({ items: [sampleCampaign], totalCount: 1, page: 1, pageSize: 10, totalPages: 1 })
      ),
      approve: vi.fn().mockReturnValue(of({ ...sampleCampaign, status: 'Live' })),
      reject: vi.fn().mockReturnValue(of({ ...sampleCampaign, status: 'Rejected' }))
    };

    await TestBed.configureTestingModule({
      imports: [ReviewQueueComponent],
      providers: [
        provideRouter([]),
        { provide: CampaignReviewService, useValue: reviewServiceMock },
        ToastService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReviewQueueComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render pending campaigns list', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Clean Water Project');
    expect(el.textContent).toContain('PendingReview');
  });

  it('should show empty state when no pending campaigns exist', () => {
    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      of({ items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 1 })
    );
    (component as any).loadPending();
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('No campaigns waiting for review');
  });

  it('should show error state when loading fails', () => {
    reviewServiceMock.getPendingReview.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500, error: { detail: 'Server error' } }))
    );
    (component as any).loadPending();
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Failed to load review queue');
    expect(el.textContent).toContain('Server error');
  });

  it('should remove campaign from list on approve confirm', () => {
    (component as any).openApproveConfirm(sampleCampaign);
    (component as any).confirmApprove();
    fixture.detectChanges();

    expect(reviewServiceMock.approve).toHaveBeenCalledWith(10);
    expect((component as any).items().length).toBe(0);
  });

  it('should block reject when reason is empty or whitespace', () => {
    (component as any).openRejectDialog(sampleCampaign);
    (component as any).rejectReason.set('   ');
    (component as any).submitReject();

    expect(reviewServiceMock.reject).not.toHaveBeenCalled();
    expect((component as any).rejectError()).toBe('Rejection reason is required.');
  });
});
