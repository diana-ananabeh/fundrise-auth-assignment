import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialogComponent } from './confirm-dialog';

describe('ConfirmDialogComponent', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function (this: HTMLDialogElement): void {
        this.setAttribute('open', '');
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: function (this: HTMLDialogElement): void {
        this.removeAttribute('open');
      },
    });
  });

  it('does not allow confirmation when a required reason is empty', async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmDialogComponent] }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.detectChanges();

    const confirmButton = fixture.nativeElement.querySelector('.btn-danger') as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);

    const onConfirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(onConfirmed);
    confirmButton.click();
    expect(onConfirmed).not.toHaveBeenCalled();
  });

  it('emits the trimmed reason when confirmation is valid', async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmDialogComponent] }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', true);
    fixture.detectChanges();

    const onConfirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(onConfirmed);

    const reasonField = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    reasonField.value = '  Incomplete documentation  ';
    reasonField.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.btn-danger') as HTMLButtonElement).click();
    expect(onConfirmed).toHaveBeenCalledWith('Incomplete documentation');
  });

  it('allows confirmation without a reason when a reason is optional', async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmDialogComponent] }).compileComponents();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('requireReason', false);
    fixture.detectChanges();

    const onConfirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(onConfirmed);
    (fixture.nativeElement.querySelector('.btn-danger') as HTMLButtonElement).click();

    expect(onConfirmed).toHaveBeenCalledWith('');
  });

  it('closes on Escape and returns focus to the element that opened it', async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmDialogComponent] }).compileComponents();

    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const escapeEvent = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(escapeEvent);
    fixture.detectChanges();

    expect(escapeEvent.defaultPrevented).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(trigger);

    trigger.remove();
  });
});
