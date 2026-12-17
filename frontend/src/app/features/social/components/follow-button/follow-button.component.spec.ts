import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { FollowService } from '../../services/follow.service';
import { FollowButtonComponent } from './follow-button.component';

describe('FollowButtonComponent', () => {
  let fixture: ComponentFixture<FollowButtonComponent>;
  let followServiceMock: { follow: ReturnType<typeof vi.fn>; unfollow: ReturnType<typeof vi.fn> };
  let toastMock: { showError: ReturnType<typeof vi.fn>; showInfo: ReturnType<typeof vi.fn> };
  let roleSig: ReturnType<typeof signal<'Admin' | 'CampaignOwner' | 'Backer' | null>>;
  let loggedInSig: ReturnType<typeof signal<boolean>>;

  function setup(initialFollowing = false, canFollow = true) {
    followServiceMock = {
      follow: vi.fn().mockReturnValue(of({ campaignId: 10, followedAt: '2026-12-01T00:00:00Z' })),
      unfollow: vi.fn().mockReturnValue(of(void 0)),
    };
    toastMock = { showError: vi.fn(), showInfo: vi.fn() };
    roleSig = signal<'Admin' | 'CampaignOwner' | 'Backer' | null>('Backer');
    loggedInSig = signal(true);

    TestBed.configureTestingModule({
      imports: [FollowButtonComponent],
      providers: [
        provideRouter([]),
        { provide: FollowService, useValue: followServiceMock },
        { provide: ToastService, useValue: toastMock },
        { provide: AuthService, useValue: { role: roleSig, isLoggedIn: loggedInSig } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FollowButtonComponent);
    fixture.componentRef.setInput('campaignId', 10);
    fixture.componentRef.setInput('initialFollowing', initialFollowing);
    fixture.componentRef.setInput('canFollow', canFollow);
    fixture.detectChanges();
  }

  it('should toggle Follow -> Following optimistically', () => {
    setup(false);
    const btn: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(btn.textContent).toContain('Follow');

    btn.click();
    fixture.detectChanges();
    expect(followServiceMock.follow).toHaveBeenCalledWith(10);
    expect(btn.textContent).toContain('Following');
  });

  it('should rollback and toast on error', () => {
    setup(false);
    followServiceMock.follow.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500, error: { detail: 'Failed' } }))
    );

    const btn: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    btn.click();
    fixture.detectChanges();

    expect(btn.textContent).toContain('Follow');
    expect(toastMock.showError).toHaveBeenCalledWith('Failed');
  });

  it('should keep Following state on 409 conflict', () => {
    setup(false);
    followServiceMock.follow.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 409 }))
    );

    const btn: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    btn.click();
    fixture.detectChanges();

    expect(btn.textContent).toContain('Following');
    expect(toastMock.showInfo).toHaveBeenCalled();
  });

  it('should ignore double-click while pending', () => {
    setup(false);
    const subj = new Subject<any>();
    followServiceMock.follow.mockReturnValueOnce(subj.asObservable());

    const btn: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    btn.click();
    fixture.detectChanges();
    expect(btn.disabled).toBe(true);
    btn.click();
    expect(followServiceMock.follow).toHaveBeenCalledTimes(1);
  });

  it('should show login link for Visitor and nothing for Admin or !canFollow', () => {
    setup(false);
    loggedInSig.set(false);
    roleSig.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a')?.textContent).toContain('Log in to follow');

    loggedInSig.set(true);
    roleSig.set('Admin');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(fixture.nativeElement.querySelector('a')).toBeNull();

    roleSig.set('CampaignOwner');
    fixture.componentRef.setInput('canFollow', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
