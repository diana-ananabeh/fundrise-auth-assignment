import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { parseProblemDetails } from '../../../../core/errors';
import { ToastService } from '../../../../core/toast/toast.service';

export interface CreateCampaignUpdateRequest {
  title: string;
  text: string;
  imageUrl: string | null;
}

const ALLOWED_UPDATE_STATUSES = new Set(['Live', 'Successful', 'Failed']);

@Component({
  selector: 'app-post-update-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './post-update-form.component.html',
  styleUrl: './post-update-form.component.css',
})
export class PostUpdateFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  readonly campaignId = input.required<number>();
  readonly ownerId = input.required<string | number>();
  readonly currentUserId = input<string | number | null>(null);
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
    title: ['', [Validators.required, Validators.maxLength(200)]],
    text: ['', [Validators.required]],
    imageUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]],
  });

  onSubmit(): void {
    if (this.form.invalid || this.isSubmitting() || !this.canPost()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const trimmedImageUrl = raw.imageUrl.trim();

    const payload: CreateCampaignUpdateRequest = {
      title: raw.title.trim(),
      text: raw.text.trim(),
      imageUrl: trimmedImageUrl.length > 0 ? trimmedImageUrl : null,
    };

    this.isSubmitting.set(true);
    this.error.set(null);

    this.http
      .post(`${environment.apiUrl}/campaigns/${this.campaignId()}/updates`, payload)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          this.toast.showSuccess('Campaign update posted successfully.');
          this.form.reset({ title: '', text: '', imageUrl: '' });
          this.updatePosted.emit();
        },
        error: (err: HttpErrorResponse) => {
          const parsed = parseProblemDetails(err);
          this.error.set(parsed.detail || 'Failed to post campaign update. Please try again.');
        },
      });
  }
}
