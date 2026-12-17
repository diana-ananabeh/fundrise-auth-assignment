import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../../../../environments/environment';
import { ToastService } from '../../../../../core/toast/toast.service';
import { CommentActionsComponent, CommentItem } from './comment-actions.component';

describe('CommentActionsComponent', () => {
  let fixture: ComponentFixture<CommentActionsComponent>;
  let component: CommentActionsComponent;
  let httpMock: HttpTestingController;
  let toastSpy: { showSuccess: ReturnType<typeof vi.fn>; showError: ReturnType<typeof vi.fn> };

  const baseComment: CommentItem = {
    id: 42,
    campaignId: 10,
    authorId: 99,
    text: 'When will rewards ship?',
    parentId: null,
    isHidden: false,
    replies: [],
  };

  beforeEach(async () => {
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

    fixture.componentRef.setInput('campaignId', 10);
    fixture.componentRef.setInput('comment', baseComment);
    fixture.componentRef.setInput('campaignOwnerId', 7);
    fixture.componentRef.setInput('currentUserId', 7);
    fixture.componentRef.setInput('currentUserRole', 'CampaignOwner');
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('shows Reply and Hide for campaign owner', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('textarea')).not.toBeNull();
    expect(el.textContent).toContain('Reply');
    expect(el.textContent).toContain('Hide');
  });

  it('shows only Hide (no Reply) for Admin', () => {
    fixture.componentRef.setInput('currentUserId', 1);
    fixture.componentRef.setInput('currentUserRole', 'Admin');
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('textarea')).toBeNull();
    expect(el.textContent).toContain('Hide');
  });

  it('shows neither Reply nor Hide for Backer or Visitor', () => {
    fixture.componentRef.setInput('currentUserId', 50);
    fixture.componentRef.setInput('currentUserRole', 'Backer');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('');

    fixture.componentRef.setInput('currentUserId', null);
    fixture.componentRef.setInput('currentUserRole', null);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('');
  });

  it('posts reply to /api/comments/{id}/reply and emits replyCreated', () => {
    const emitted: CommentItem[] = [];
    component.replyCreated.subscribe((c) => emitted.push(c));

    component.replyText.set('Next week!');
    fixture.detectChanges();
    component.submitReply();

    const req = httpMock.expectOne(`${environment.apiUrl}/comments/42/reply`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ text: 'Next week!' });

    const reply: CommentItem = { ...baseComment, id: 43, parentId: 42, text: 'Next week!' };
    req.flush(reply);

    expect(emitted).toEqual([reply]);
    expect(component.replyText()).toBe('');
    expect(toastSpy.showSuccess).toHaveBeenCalled();
  });

  it('hides comment via PATCH /api/comments/{id}/hide after confirmation and emits commentHidden', () => {
    const hidden: number[] = [];
    component.commentHidden.subscribe((id) => hidden.push(id));

    component.openHideConfirm();
    expect(component.confirmHideOpen()).toBe(true);

    component.confirmHide();
    const req = httpMock.expectOne(`${environment.apiUrl}/comments/42/hide`);
    expect(req.request.method).toBe('PATCH');
    req.flush(null);

    expect(hidden).toEqual([42]);
    expect(component.confirmHideOpen()).toBe(false);
    expect(toastSpy.showSuccess).toHaveBeenCalled();
  });
});
