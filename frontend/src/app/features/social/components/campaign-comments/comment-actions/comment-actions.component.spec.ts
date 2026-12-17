import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../../../../environments/environment';
import { ToastService } from '../../../../../core/toast/toast.service';
import { CommentActionsComponent, CommentResponse } from './comment-actions.component';

describe('CommentActionsComponent', () => {
  let fixture: ComponentFixture<CommentActionsComponent>;
  let component: CommentActionsComponent;
  let httpMock: HttpTestingController;
  let toastSpy: { showSuccess: ReturnType<typeof vi.fn>; showError: ReturnType<typeof vi.fn> };

  const baseComment: CommentResponse = {
    id: 42,
    campaignId: 10,
    userId: 99,
    userName: 'Alice',
    userPhotoUrl: null,
    parentId: null,
    text: 'When will rewards ship?',
    createdAt: '2026-12-17T10:00:00Z',
    replies: [],
  };

  beforeEach(async () => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    }
    toastSpy = { showSuccess: vi.fn(), showError: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CommentActionsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ToastService, useValue: toastSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentActionsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);

    fixture.componentRef.setInput('comment', baseComment);
    fixture.componentRef.setInput('campaignOwnerId', 7);
    fixture.componentRef.setInput('currentUserId', 7);
    fixture.componentRef.setInput('currentUserRole', 'CampaignOwner');
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('shows Reply and Hide for campaign owner on top-level comment', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.comment-actions')).not.toBeNull();
    expect(el.querySelector('textarea')).not.toBeNull();
    expect(el.textContent).toContain('Reply');
    expect(el.textContent).toContain('Hide');
  });

  it('hides Reply when comment already has a parentId', () => {
    fixture.componentRef.setInput('comment', { ...baseComment, id: 43, parentId: 42 });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('textarea')).toBeNull();
    expect(el.textContent).toContain('Hide');
  });

  it('shows only Hide (no Reply) for Admin even if userId matches campaignOwnerId', () => {
    fixture.componentRef.setInput('currentUserId', 7);
    fixture.componentRef.setInput('currentUserRole', 'Admin');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('textarea')).toBeNull();
    expect(el.textContent).toContain('Hide');
  });

  it('shows neither Reply nor Hide for Backer (even if id matches owner) or Visitor', () => {
    fixture.componentRef.setInput('currentUserId', 7);
    fixture.componentRef.setInput('currentUserRole', 'Backer');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.comment-actions')).toBeNull();

    fixture.componentRef.setInput('currentUserId', null);
    fixture.componentRef.setInput('currentUserRole', null);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.comment-actions')).toBeNull();
  });

  it('disables Reply button for empty or whitespace-only text', () => {
    const el: HTMLElement = fixture.nativeElement;
    const replyBtn = el.querySelector('button.btn-primary') as HTMLButtonElement;
    expect(replyBtn.disabled).toBe(true);

    const textarea = el.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = '   ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(replyBtn.disabled).toBe(true);
  });

  it('posts reply on button click and emits replyCreated', () => {
    const emitted: CommentResponse[] = [];
    component.replyCreated.subscribe((c) => emitted.push(c));

    const el: HTMLElement = fixture.nativeElement;
    const textarea = el.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'Next week!';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const replyBtn = el.querySelector('button.btn-primary') as HTMLButtonElement;
    replyBtn.click();

    const req = httpMock.expectOne(`${environment.apiUrl}/comments/42/reply`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ text: 'Next week!' });

    const reply: CommentResponse = { ...baseComment, id: 43, parentId: 42, text: 'Next week!' };
    req.flush(reply);

    expect(emitted).toEqual([reply]);
    expect(component.replyText()).toBe('');
    expect(toastSpy.showSuccess).toHaveBeenCalled();
  });

  it('preserves replyText, re-enables button, and shows field error on reply failure', () => {
    const el: HTMLElement = fixture.nativeElement;
    const textarea = el.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'Too long reply';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const replyBtn = el.querySelector('button.btn-primary') as HTMLButtonElement;
    replyBtn.click();

    const req = httpMock.expectOne(`${environment.apiUrl}/comments/42/reply`);
    req.flush(
      {
        title: 'Validation failed',
        detail: null,
        errors: { text: ['Reply text must not exceed 1000 characters.'] },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(component.replyText()).toBe('Too long reply');
    expect(replyBtn.disabled).toBe(false);
    expect(toastSpy.showError).toHaveBeenCalledWith('Reply text must not exceed 1000 characters.');
  });

  it('sends no request when hide confirmation is cancelled', () => {
    const el: HTMLElement = fixture.nativeElement;
    const hideBtn = el.querySelector('button.btn-outline-danger') as HTMLButtonElement;
    hideBtn.click();
    fixture.detectChanges();

    expect(component.confirmHideOpen()).toBe(true);
    component.closeHideConfirm();
    fixture.detectChanges();

    expect(component.confirmHideOpen()).toBe(false);
    httpMock.expectNone(`${environment.apiUrl}/comments/42/hide`);
  });

  it('keeps dialog open and shows error inside dialog when hide fails', () => {
    const hidden: number[] = [];
    component.commentHidden.subscribe((id) => hidden.push(id));

    const el: HTMLElement = fixture.nativeElement;
    const hideBtn = el.querySelector('button.btn-outline-danger') as HTMLButtonElement;
    hideBtn.click();
    fixture.detectChanges();

    const confirmBtn = (el.querySelector('dialog button[type="submit"]') ??
      el.querySelectorAll('dialog button')[1]) as HTMLButtonElement;
    confirmBtn.click();

    const req = httpMock.expectOne(`${environment.apiUrl}/comments/42/hide`);
    req.flush({ detail: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(component.confirmHideOpen()).toBe(true);
    const alert = el.querySelector('dialog .alert');
    expect(alert?.textContent).toContain('Forbidden');
    expect(hidden).toEqual([]);
  });

  it('hides comment via PATCH /api/comments/{id}/hide after confirmation and emits commentHidden', () => {
    const hidden: number[] = [];
    component.commentHidden.subscribe((id) => hidden.push(id));

    const el: HTMLElement = fixture.nativeElement;
    const hideBtn = el.querySelector('button.btn-outline-danger') as HTMLButtonElement;
    hideBtn.click();
    fixture.detectChanges();

    const confirmBtn = (el.querySelector('dialog button[type="submit"]') ??
      el.querySelectorAll('dialog button')[1]) as HTMLButtonElement;
    confirmBtn.click();

    const req = httpMock.expectOne(`${environment.apiUrl}/comments/42/hide`);
    expect(req.request.method).toBe('PATCH');
    req.flush(null);

    expect(hidden).toEqual([42]);
    expect(component.confirmHideOpen()).toBe(false);
    expect(toastSpy.showSuccess).toHaveBeenCalled();
  });
});
