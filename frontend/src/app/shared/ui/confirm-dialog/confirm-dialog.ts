import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/** Accessible native confirmation dialog with optional reason validation. */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  private static nextDialogId = 0;

  readonly open = input(false);
  readonly dialogId = input(`fundrise-confirm-dialog-${ConfirmDialogComponent.nextDialogId++}`);

  readonly title = input('Are you sure?');
  readonly message = input('Please confirm that you want to continue.');
  readonly confirmText = input('Confirm');
  readonly cancelText = input('Cancel');
  readonly requireReason = input(false);
  readonly reasonLabel = input('Reason');
  readonly reasonPlaceholder = input('Enter a reason...');

  readonly maxLength = input<number | null>(null);
  readonly busy = input(false);
  readonly confirmDisabled = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly closeOnConfirm = input(true);

  /** Emits the trimmed reason, or an empty string when no reason is required. */
  readonly confirmed = output<string>();
  readonly cancelled = output<void>();
  readonly reasonChanged = output<string>();

  protected readonly reason = signal('');

  protected readonly reasonError = computed(() => {
    if (!this.requireReason()) {
      return null;
    }

    const reason = this.reason();
    const maxLength = this.maxLength();

    if (!reason.trim()) {
      return 'A reason is required before you can continue.';
    }

    if (maxLength !== null && reason.length > maxLength) {
      return `The reason cannot exceed ${maxLength} characters.`;
    }

    return null;
  });

  protected readonly canConfirm = computed(
    () => !this.busy() && !this.confirmDisabled() && this.reasonError() === null,
  );

  private readonly dialogElement = viewChild<ElementRef<HTMLDialogElement>>('dialogElement');

  private readonly reasonField = viewChild<ElementRef<HTMLTextAreaElement>>('reasonField');

  private readonly confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmButton');

  private returnFocusTo: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const shouldOpen = this.open();
      const dialog = this.dialogElement()?.nativeElement;

      if (!dialog) {
        return;
      }

      if (shouldOpen && !dialog.open) {
        this.reason.set('');

        this.returnFocusTo =
          typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;

        dialog.showModal();

        const field = this.requireReason() ? this.reasonField()?.nativeElement : undefined;

        (field ?? this.confirmButton()?.nativeElement)?.focus();
      } else if (!shouldOpen && dialog.open) {
        dialog.close();
        this.restoreFocus();
      }
    });
  }

  protected onReasonChange(value: string): void {
    if (this.busy()) {
      return;
    }

    this.reason.set(value);
    this.reasonChanged.emit(value);
  }

  protected onConfirm(): void {
    if (!this.canConfirm()) {
      return;
    }

    const submittedReason = this.requireReason() ? this.reason().trim() : '';

    if (this.closeOnConfirm()) {
      this.closeDialog();
    }

    this.confirmed.emit(submittedReason);
  }

  protected onCancel(): void {
    if (this.busy()) {
      return;
    }

    this.closeDialog();
    this.cancelled.emit();
  }

  /** Prevent native Escape dismissal while a request is in flight. */
  protected onEscape(event: Event): void {
    event.preventDefault();

    if (!this.busy()) {
      this.onCancel();
    }
  }

  private closeDialog(): void {
    const dialog = this.dialogElement()?.nativeElement;

    if (dialog?.open) {
      dialog.close();
    }

    this.restoreFocus();
  }

  private restoreFocus(): void {
    this.returnFocusTo?.focus();
    this.returnFocusTo = null;
  }
}
