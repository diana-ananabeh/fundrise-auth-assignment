import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../../../core/toast/toast.service';
import { FollowService, FollowedCampaignDto } from '../../services/follow.service';
import { FollowedCampaignsComponent } from './followed-campaigns.component';

describe('FollowedCampaignsComponent', () => {
  let fixture: ComponentFixture<FollowedCampaignsComponent>;
  let followServiceMock: {
    getFollowed: ReturnType<typeof vi.fn>;
    unfollow: ReturnType<typeof vi.fn>;
  };

  const sample: FollowedCampaignDto = {
    campaignId: 10,
    title: 'Clean Water',
    summary: 'Summary',
    coverImageUrl: '/uploads/c10.jpg',
    status: 'Live',
    goal: 1000,
    raisedAmount: 250,
    backersCount: 3,
    endDate: null,
    followedAt: '2026-12-01T00:00:00Z',
  };

  beforeEach(async () => {
    followServiceMock = {
      getFollowed: vi.fn().mockReturnValue(
        of({ items: [sample], totalCount: 1, page: 1, pageSize: 10, totalPages: 1 })
      ),
      unfollow: vi.fn().mockReturnValue(of(void 0)),
    };

    await TestBed.configureTestingModule({
      imports: [FollowedCampaignsComponent],
      providers: [
        provideRouter([]),
        { provide: FollowService, useValue: followServiceMock },
        ToastService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FollowedCampaignsComponent);
    fixture.detectChanges();
  });

  it('should render followed campaign with goal and cover image', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Clean Water');
    expect(el.textContent).toContain('$1,000');
    const img = el.querySelector('img');
    expect(img?.getAttribute('src')).toContain('/uploads/c10.jpg');
  });

  it('should show empty state when no campaigns are followed', () => {
    followServiceMock.getFollowed.mockReturnValueOnce(
      of({ items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 1 })
    );
    (fixture.componentInstance as any).loadFollowed();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('You are not following any campaigns yet');
  });

  it('should show error state on fetch failure', () => {
    followServiceMock.getFollowed.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500, error: { detail: 'Server down' } }))
    );
    (fixture.componentInstance as any).loadFollowed();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Server down');
  });

  it('should refetch after unfollow and step back from empty page 2', () => {
    followServiceMock.getFollowed
      .mockReturnValueOnce(of({ items: [sample], totalCount: 11, page: 2, pageSize: 10, totalPages: 2 }))
      .mockReturnValueOnce(of({ items: [], totalCount: 10, page: 2, pageSize: 10, totalPages: 1 }))
      .mockReturnValueOnce(of({ items: [sample], totalCount: 10, page: 1, pageSize: 10, totalPages: 1 }));

    (fixture.componentInstance as any).onPageChange(2);
    fixture.detectChanges();

    const unfollowBtn: HTMLButtonElement = fixture.nativeElement.querySelector('button.btn-outline-danger');
    unfollowBtn.click();
    fixture.detectChanges();

    expect(followServiceMock.unfollow).toHaveBeenCalledWith(10);
    expect(followServiceMock.getFollowed).toHaveBeenLastCalledWith(1, 10);
  });
});
