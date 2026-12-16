
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogComponent } from './confirm-dialog';

describe('ConfirmDialogComponent', () => {
  const originalShowModal = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'showModal',
  );

  const originalClose = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    'close',
  );

  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      writable: true,
      value: function (this: HTMLDialogElement): void {
        this.setAttribute('open', '');
      },
    });

    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      writable: true,
      value: function (this: HTMLDialogElement): void {
        this.removeAttribute('open');
      },
    });
  });

  afterEach(() => {
    if (originalShowModal) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'showModal',
        originalShowModal,
      );
    } else {
      Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    }

    if (originalClose) {
      Object.defineProperty(
        HTMLDialogElement.prototype,
        'close',
        originalClose,
      );
    } else {
      Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
    }
  });

  it('does not allow confirmation when a required reason is empty', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.detectChanges();

    const confirmButton = fixture.nativeElement.querySelector(
      '.btn-danger',
    ) as HTMLButtonElement;

    expect(confirmButton.disabled).toBe(true);

    const onConfirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(onConfirmed);

    confirmButton.click();

    expect(onConfirmed).not.toHaveBeenCalled();
  });

  it('emits the trimmed reason when confirmation is valid', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.detectChanges();

    const onConfirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(onConfirmed);

    const reasonField = fixture.nativeElement.querySelector(
      'textarea',
    ) as HTMLTextAreaElement;

    reasonField.value = '  Incomplete documentation  ';
    reasonField.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (
      fixture.nativeElement.querySelector('.btn-danger') as HTMLButtonElement
    ).click();

    expect(onConfirmed).toHaveBeenCalledWith('Incomplete documentation');
  });

  it('allows confirmation without a reason when a reason is optional', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', false);
    fixture.detectChanges();

    const onConfirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(onConfirmed);

    (
      fixture.nativeElement.querySelector('.btn-danger') as HTMLButtonElement
    ).click();

    expect(onConfirmed).toHaveBeenCalledWith('');
  });

  it('closes automatically on confirmation by default', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector(
      'dialog',
    ) as HTMLDialogElement;

    const button = fixture.nativeElement.querySelector(
      '.btn-danger',
    ) as HTMLButtonElement;

    expect(dialog.open).toBe(true);

    button.click();

    expect(dialog.open).toBe(false);
  });

  it('closes on Escape and returns focus to the element that opened it', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    try {
      const fixture = TestBed.createComponent(ConfirmDialogComponent);
      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();

      const dialog = fixture.nativeElement.querySelector(
        'dialog',
      ) as HTMLDialogElement;

      const escapeEvent = new Event('cancel', {
        cancelable: true,
      });

      dialog.dispatchEvent(escapeEvent);
      fixture.detectChanges();

      expect(escapeEvent.defaultPrevented).toBe(true);
      expect(dialog.open).toBe(false);
      expect(document.activeElement).toBe(trigger);
    } finally {
      trigger.remove();
    }
  });

  it('enforces the configured maximum reason length', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.componentRef.setInput('maxLength', 1000);
    fixture.detectChanges();

    const field = fixture.nativeElement.querySelector(
      'textarea',
    ) as HTMLTextAreaElement;

    const button = fixture.nativeElement.querySelector(
      '.btn-danger',
    ) as HTMLButtonElement;

    const onConfirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(onConfirmed);

    expect(field.maxLength).toBe(1000);

    field.value = 'a'.repeat(1001);
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(button.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'cannot exceed 1000 characters',
    );

    button.click();

    expect(onConfirmed).not.toHaveBeenCalled();

    field.value = 'a'.repeat(1000);
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(button.disabled).toBe(false);

    button.click();

    expect(onConfirmed).toHaveBeenCalledWith('a'.repeat(1000));
  });

  it('keeps the dialog open until the parent closes it in controlled mode', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.componentRef.setInput('closeOnConfirm', false);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector(
      'dialog',
    ) as HTMLDialogElement;

    const field = fixture.nativeElement.querySelector(
      'textarea',
    ) as HTMLTextAreaElement;

    const button = fixture.nativeElement.querySelector(
      '.btn-danger',
    ) as HTMLButtonElement;

    const onConfirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(onConfirmed);

    field.value = 'Admin cancellation';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    button.click();
    fixture.detectChanges();

    expect(onConfirmed).toHaveBeenCalledWith('Admin cancellation');
    expect(dialog.open).toBe(true);
    expect(field.value).toBe('Admin cancellation');

    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();

    expect(dialog.open).toBe(false);
  });

  it('prevents confirmation and dismissal while busy', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.componentRef.setInput('closeOnConfirm', false);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector(
      'dialog',
    ) as HTMLDialogElement;

    const field = fixture.nativeElement.querySelector(
      'textarea',
    ) as HTMLTextAreaElement;

    const confirmButton = fixture.nativeElement.querySelector(
      '.btn-danger',
    ) as HTMLButtonElement;

    const cancelButton = fixture.nativeElement.querySelector(
      '.btn-outline-secondary',
    ) as HTMLButtonElement;

    const onConfirmed = vi.fn();
    const onCancelled = vi.fn();

    fixture.componentInstance.confirmed.subscribe(onConfirmed);
    fixture.componentInstance.cancelled.subscribe(onCancelled);

    field.value = 'Admin cancellation';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();

    expect(field.disabled).toBe(true);
    expect(confirmButton.disabled).toBe(true);
    expect(cancelButton.disabled).toBe(true);
    expect(dialog.getAttribute('aria-busy')).toBe('true');

    confirmButton.click();
    cancelButton.click();

    const escapeEvent = new Event('cancel', {
      cancelable: true,
    });

    dialog.dispatchEvent(escapeEvent);

    dialog.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );

    fixture.detectChanges();

    expect(escapeEvent.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(true);
    expect(field.value).toBe('Admin cancellation');
    expect(onConfirmed).not.toHaveBeenCalled();
    expect(onCancelled).not.toHaveBeenCalled();

    fixture.componentRef.setInput('busy', false);
    fixture.detectChanges();

    expect(field.disabled).toBe(false);
    expect(confirmButton.disabled).toBe(false);
    expect(cancelButton.disabled).toBe(false);

    cancelButton.click();

    expect(onCancelled).toHaveBeenCalledOnce();
    expect(dialog.open).toBe(false);
  });

  it('displays inline errors without clearing the entered reason', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.componentRef.setInput('closeOnConfirm', false);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector(
      'dialog',
    ) as HTMLDialogElement;

    const field = fixture.nativeElement.querySelector(
      'textarea',
    ) as HTMLTextAreaElement;

    field.value = 'Admin cancellation';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();

    fixture.componentRef.setInput('busy', false);
    fixture.componentRef.setInput(
      'errorMessage',
      'Unable to cancel the campaign.',
    );

    fixture.detectChanges();

    expect(dialog.open).toBe(true);
    expect(field.value).toBe('Admin cancellation');

    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
      'Unable to cancel the campaign.',
    );

    fixture.componentRef.setInput('errorMessage', null);
    fixture.detectChanges();

    expect(dialog.querySelector('[role="alert"]')).toBeNull();
    expect(field.value).toBe('Admin cancellation');
  });

  it('resets the reason when a new dialog session opens', async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.detectChanges();

    const field = fixture.nativeElement.querySelector(
      'textarea',
    ) as HTMLTextAreaElement;

    field.value = 'Previous reason';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();

    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    expect(field.value).toBe('');
  });
});
