import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { LanguageService } from '../../../core/i18n/language.service';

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

  protected readonly i18n = inject(LanguageService);

  readonly open = input(false);

  readonly dialogId = input(
    `fundrise-confirm-dialog-${ConfirmDialogComponent.nextDialogId++}`,
  );

  readonly title = input<string>();
  readonly message = input<string>();
  readonly confirmText = input<string>();
  readonly cancelText = input<string>();

  readonly requireReason = input(false);
  readonly reasonLabel = input<string>();
  readonly reasonPlaceholder = input<string>();

  readonly maxLength = input<number | null>(null);
  readonly busy = input(false);
  readonly confirmDisabled = input(false);
  readonly errorMessage = input<string | null>(null);
  readonly closeOnConfirm = input(true);

  readonly confirmed = output<string>();
  readonly cancelled = output<void>();
  readonly reasonChanged = output<string>();

  protected readonly reason = signal('');

  protected readonly displayTitle = computed(
    () => this.title() ?? this.i18n.t('shared.confirm.title'),
  );

  protected readonly displayMessage = computed(
    () => this.message() ?? this.i18n.t('shared.confirm.message'),
  );

  protected readonly displayConfirmText = computed(
    () =>
      this.confirmText() ??
      this.i18n.t('shared.confirm.confirm'),
  );

  protected readonly displayCancelText = computed(
    () =>
      this.cancelText() ??
      this.i18n.t('shared.confirm.cancel'),
  );

  protected readonly displayReasonLabel = computed(
    () =>
      this.reasonLabel() ??
      this.i18n.t('shared.confirm.reason'),
  );

  protected readonly displayReasonPlaceholder = computed(
    () =>
      this.reasonPlaceholder() ??
      this.i18n.t('shared.confirm.placeholder'),
  );

  protected readonly reasonError = computed(() => {
    if (!this.requireReason()) {
      return null;
    }

    const reason = this.reason();
    const maxLength = this.maxLength();

    if (!reason.trim()) {
      return this.i18n.t('shared.confirm.reasonRequired');
    }

    if (
      maxLength !== null &&
      reason.length > maxLength
    ) {
      return this.i18n.format(
        'shared.confirm.reasonLength',
        { max: maxLength },
      );
    }

    return null;
  });

  protected readonly canConfirm = computed(
    () =>
      !this.busy() &&
      !this.confirmDisabled() &&
      this.reasonError() === null,
  );

  private readonly dialogElement =
    viewChild<ElementRef<HTMLDialogElement>>('dialogElement');

  private readonly reasonField =
    viewChild<ElementRef<HTMLTextAreaElement>>('reasonField');

  private readonly confirmButton =
    viewChild<ElementRef<HTMLButtonElement>>('confirmButton');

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
          typeof document !== 'undefined' &&
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;

        dialog.showModal();

        const field = this.requireReason()
          ? this.reasonField()?.nativeElement
          : undefined;

        (
          field ??
          this.confirmButton()?.nativeElement
        )?.focus();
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

    const submittedReason = this.requireReason()
      ? this.reason().trim()
      : '';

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