import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignUpdatesService } from '../../services/campaign-updates.service';
import { PostUpdateFormComponent } from './post-update-form.component';

describe('PostUpdateFormComponent', () => {
  let fixture: ComponentFixture<PostUpdateFormComponent>;
  let component: PostUpdateFormComponent;
  let serviceMock: { createUpdate: ReturnType<typeof vi.fn> };

  function setup(ownerId: number, currentUserId: number | null, status: string) {
    serviceMock = {
      createUpdate: vi
        .fn()
        .mockReturnValue(
          of({
            id: 1,
            campaignId: 5,
            title: 'T',
            text: 'B',
            imageUrl: null,
            createdAt: '2026-12-01T00:00:00Z',
          }),
        ),
    };

    TestBed.configureTestingModule({
      imports: [PostUpdateFormComponent],
      providers: [{ provide: CampaignUpdatesService, useValue: serviceMock }, ToastService],
    }).compileComponents();

    fixture = TestBed.createComponent(PostUpdateFormComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('campaignId', 5);
    fixture.componentRef.setInput('ownerId', ownerId);
    fixture.componentRef.setInput('currentUserId', currentUserId);
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
  }

  it.each([
    ['Live', true],
    ['Successful', true],
    ['Failed', true],
    ['Draft', false],
    ['PendingReview', false],
    ['Rejected', false],
    ['Cancelled', false],
  ])('owner visibility for status %s should be %s', (status, expected) => {
    setup(10, 10, status);
    expect(component.canPost()).toBe(expected);
  });

  it('non-owner and anonymous cannot post', () => {
    setup(10, 99, 'Live');
    expect(component.canPost()).toBe(false);

    TestBed.resetTestingModule();
    setup(10, null, 'Live');
    expect(component.canPost()).toBe(false);
  });

  it('should reject whitespace-only title and text', () => {
    setup(10, 10, 'Live');
    component.form.setValue({ title: '   ', text: '   ', imageUrl: '' });
    expect(component.form.invalid).toBe(true);
  });

  it('should reject invalid imageUrl pattern', () => {
    setup(10, 10, 'Live');
    component.form.setValue({ title: 'Valid', text: 'Valid body', imageUrl: 'not-a-url' });
    expect(component.form.controls.imageUrl.invalid).toBe(true);
  });

  it('should submit trimmed payload and emit updatePosted', () => {
    setup(10, 10, 'Live');
    const emitted = vi.fn();
    component.updatePosted.subscribe(emitted);

    component.form.setValue({ title: '  News  ', text: '  Body  ', imageUrl: '' });
    component.onSubmit();

    expect(serviceMock.createUpdate).toHaveBeenCalledWith(5, {
      title: 'News',
      text: 'Body',
      imageUrl: null,
    });
    expect(emitted).toHaveBeenCalled();
  });

  it('should surface 400/403/404 error in alert', () => {
    setup(10, 10, 'Live');
    serviceMock.createUpdate.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 403, error: { detail: 'Forbidden' } })),
    );

    component.form.setValue({ title: 'News', text: 'Body', imageUrl: '' });
    component.onSubmit();

    expect(component.error()).toBe('Forbidden');
  });
});
