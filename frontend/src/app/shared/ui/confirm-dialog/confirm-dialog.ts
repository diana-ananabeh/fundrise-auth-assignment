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
  readonly dialogId = input(
    `fundrise-confirm-dialog-${ConfirmDialogComponent.nextDialogId++}`
  );
  readonly title = input('Are you sure?');
  readonly message = input('Please confirm that you want to continue.');
  readonly confirmText = input('Confirm');
  readonly cancelText = input('Cancel');
  readonly requireReason = input(false);
  readonly reasonLabel = input('Reason');
  readonly reasonPlaceholder = input('Enter a reason...');

  /** Emits the trimmed reason, or an empty string when no reason is required. */
  readonly confirmed = output<string>();
  readonly cancelled = output<void>();

  protected readonly reason = signal('');
  protected readonly canConfirm = computed(
    () => !this.requireReason() || this.reason().trim().length > 0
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

        const field = this.requireReason()
          ? this.reasonField()?.nativeElement
          : undefined;

        (field ?? this.confirmButton()?.nativeElement)?.focus();
      } else if (!shouldOpen && dialog.open) {
        dialog.close();
        this.restoreFocus();
      }
    });
  }

  protected onReasonChange(value: string): void {
    this.reason.set(value);
  }

  protected onConfirm(): void {
    if (!this.canConfirm()) {
      return;
    }

    const submittedReason = this.requireReason()
      ? this.reason().trim()
      : '';

    this.closeDialog();
    this.confirmed.emit(submittedReason);
  }

  protected onCancel(): void {
    this.closeDialog();
    this.cancelled.emit();
  }

  /** Native dialog emits this event when the user presses Escape. */
  protected onEscape(event: Event): void {
    event.preventDefault();
    this.onCancel();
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
