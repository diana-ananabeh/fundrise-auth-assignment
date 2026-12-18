import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignUpdatesService } from '../../services/campaign-updates.service';
import { CampaignUpdatesComponent } from './campaign-updates.component';

describe('CampaignUpdatesComponent', () => {
  let fixture: ComponentFixture<CampaignUpdatesComponent>;
  let serviceMock: {
    getUpdates: ReturnType<typeof vi.fn>;
    createUpdate: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    serviceMock = {
      getUpdates: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 1,
              campaignId: 5,
              title: 'First Update',
              text: 'We launched!',
              imageUrl: null,
              createdAt: '2026-12-01T00:00:00Z',
            },
          ],
          totalCount: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        }),
      ),
      createUpdate: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [CampaignUpdatesComponent],
      providers: [{ provide: CampaignUpdatesService, useValue: serviceMock }, ToastService],
    }).compileComponents();

    fixture = TestBed.createComponent(CampaignUpdatesComponent);
    fixture.componentRef.setInput('campaignId', 5);
    fixture.componentRef.setInput('ownerId', 1);
    fixture.componentRef.setInput('currentUserId', 2);
    fixture.componentRef.setInput('status', 'Live');
    fixture.detectChanges();
  });

  it('should render updates list', () => {
    expect(fixture.nativeElement.textContent).toContain('First Update');
    expect(fixture.nativeElement.textContent).toContain('We launched!');
  });

  it('should render empty state when no updates exist', () => {
    serviceMock.getUpdates.mockReturnValueOnce(
      of({ items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 1 }),
    );
    (fixture.componentInstance as any).loadUpdates();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No updates have been posted yet.');
  });

  it('should render error state with Retry on failure', () => {
    serviceMock.getUpdates.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 403 })),
    );
    (fixture.componentInstance as any).loadUpdates();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Updates for this campaign are not publicly visible.',
    );
  });

  it('should render pagination when totalPages > 1 and load page 2', () => {
    serviceMock.getUpdates.mockReturnValue(
      of({
        items: [
          {
            id: 1,
            campaignId: 5,
            title: 'U1',
            text: 'T1',
            imageUrl: null,
            createdAt: '2026-12-01T00:00:00Z',
          },
        ],
        totalCount: 15,
        page: 1,
        pageSize: 10,
        totalPages: 2,
      }),
    );
    (fixture.componentInstance as any).loadUpdates();
    fixture.detectChanges();

    const nextBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Next'));
    expect(nextBtn).toBeTruthy();
    nextBtn!.click();
    fixture.detectChanges();

    expect(serviceMock.getUpdates).toHaveBeenCalledWith(5, 2, 10);
  });
});
