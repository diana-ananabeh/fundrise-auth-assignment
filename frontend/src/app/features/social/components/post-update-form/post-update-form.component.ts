import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import { applyFieldErrors, parseProblemDetails } from '../../../../core/errors';
import { CreateCampaignUpdateRequest } from '../../../../core/models/campaign.models';
import { ToastService } from '../../../../core/toast/toast.service';
import { CampaignUpdatesService } from '../../services/campaign-updates.service';

const ALLOWED_UPDATE_STATUSES = new Set(['Live', 'Successful', 'Failed']);

function trimmedRequired(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (typeof value !== 'string' || value.trim().length === 0) {
    return { required: true };
  }
  return null;
}

@Component({
  selector: 'app-post-update-form',
  imports: [ReactiveFormsModule],
  templateUrl: './post-update-form.component.html',
  styleUrl: './post-update-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostUpdateFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly updatesService = inject(CampaignUpdatesService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly campaignId = input.required<number>();
  readonly ownerId = input.required<number>();
  readonly currentUserId = input<number | null>(null);
  readonly status = input.required<string>();

  readonly updatePosted = output<void>();

  readonly isSubmitting = signal(false);
  readonly error = signal<string | null>(null);

  readonly canPost = computed(() => {
    const userId = this.currentUserId();
    const owner = this.ownerId();
    const campaignStatus = this.status();

    if (!userId || !owner || userId !== owner) {
      return false;
    }

    return ALLOWED_UPDATE_STATUSES.has(campaignStatus);
  });

  readonly form = this.fb.nonNullable.group({
    title: ['', [trimmedRequired, Validators.maxLength(200)]],
    text: ['', [trimmedRequired]],
    imageUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]],
  });

  protected readonly imageUrlValue = toSignal(this.form.controls.imageUrl.valueChanges, {
    initialValue: '',
  });
  protected readonly failedPreview = signal('');

  onSubmit(): void {
    if (this.form.invalid || this.isSubmitting() || !this.canPost()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const body: CreateCampaignUpdateRequest = {
      title: raw.title.trim(),
      text: raw.text.trim(),
      imageUrl: raw.imageUrl.trim() ? raw.imageUrl.trim() : null,
    };

    this.isSubmitting.set(true);
    this.error.set(null);

    this.updatesService
      .createUpdate(this.campaignId(), body)
      .pipe(
        finalize(() => this.isSubmitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.form.reset({ title: '', text: '', imageUrl: '' });
          this.toast.showSuccess('Campaign update posted.');
          this.updatePosted.emit();
        },
        error: (err: HttpErrorResponse) => {
          const parsed = parseProblemDetails(err);
          applyFieldErrors(this.form, parsed.fieldErrors);
          this.error.set(parsed.detail);
        },
      });
  }
}
