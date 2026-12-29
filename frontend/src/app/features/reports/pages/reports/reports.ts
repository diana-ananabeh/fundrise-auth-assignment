import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  catchError,
  finalize,
  from,
  ignoreElements,
  tap,
} from 'rxjs';

import { LanguageService } from '../../../../core/i18n/language.service';
import { parseBlobProblemDetails } from '../../../../core/errors';
import { ToastService } from '../../../../core/toast/toast.service';

import {
  ReportsService,
  ReportFormat,
} from '../../services/reports';

function validDate(value: string): boolean {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000')
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function dateRangeValidator(
  control: AbstractControl,
): ValidationErrors | null {
  const start = control.get('startDate')?.value;
  const end = control.get('endDate')?.value;

  if (!start || !end) {
    return null;
  }

  if (
    !validDate(start) ||
    !validDate(end) ||
    end > '9999-12-30'
  ) {
    return { invalidDate: true };
  }

  return end < start
    ? { invalidDateRange: true }
    : null;
}

@Component({
  selector: 'app-reports',
  imports: [ReactiveFormsModule],
  templateUrl: './reports.html',
  styleUrl: './reports.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reports {
  readonly i18n = inject(LanguageService);

  private readonly fb = inject(FormBuilder);
  private readonly reportsService = inject(ReportsService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly downloading = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group(
    {
      startDate: ['', Validators.required],
      endDate: ['', Validators.required],
      format: ['excel' as ReportFormat, Validators.required],
    },
    {
      validators: dateRangeValidator,
    },
  );

  download(): void {
    if (this.downloading()) {
      return;
    }

    this.error.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    const { startDate, endDate, format } =
      this.form.getRawValue();

    if (format !== 'excel' && format !== 'pdf') {
      return;
    }

    this.downloading.set(true);
    this.form.disable();

    this.reportsService
      .downloadReport(format, { startDate, endDate })
      .pipe(
        catchError((error: unknown) =>
          from(
            parseBlobProblemDetails(error, {
              0: this.i18n.t('reports.error.connection'),
              400: this.i18n.t('reports.error.request'),
            }),
          ).pipe(
            tap((parsed) => this.error.set(parsed.detail)),
            ignoreElements(),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.downloading.set(false);
          this.form.enable();
        }),
      )
      .subscribe({
        next: (response) => {
          const blob = response.body;

          const expectedType =
            format === 'excel'
              ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              : 'application/pdf';

          if (!blob || blob.size === 0) {
            this.error.set(
              this.i18n.t('reports.error.empty'),
            );
            return;
          }

          if (
            blob.type.split(';')[0].trim().toLowerCase() !==
            expectedType
          ) {
            this.error.set(
              this.i18n.t('reports.error.format'),
            );
            return;
          }

          const extension =
            format === 'excel' ? 'xlsx' : 'pdf';

          const fallback =
            `FundRise-Financial-Report-${startDate}-${endDate}.${extension}`;

          const fileName = this.getFileName(
            response.headers.get('Content-Disposition'),
            fallback,
            extension,
          );

          try {
            this.saveFile(blob, fileName);
            this.toast.showSuccess(
              this.i18n.t('reports.ready'),
            );
          } catch {
            this.error.set(
              this.i18n.t('reports.error.download'),
            );
          }
        },
      });
  }

  private saveFile(blob: Blob, fileName: string): void {
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    try {
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
    } finally {
      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        30_000,
      );
    }
  }

  private getFileName(
    disposition: string | null,
    fallback: string,
    extension: string,
  ): string {
    if (!disposition) {
      return fallback;
    }

    let fileName = '';

    const encoded = disposition.match(
      /(?:^|;)\s*filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i,
    );

    if (encoded) {
      try {
        fileName = decodeURIComponent(encoded[1].trim());
      } catch {
        return fallback;
      }
    } else {
      const regular = disposition.match(
        /(?:^|;)\s*filename\s*=\s*(?:"([^"]+)"|([^;]+))/i,
      );

      fileName = regular?.[1] ?? regular?.[2] ?? '';
    }

    fileName = Array.from(
      fileName.replace(/[\u202A-\u202E\u2066-\u2069]/g, ''),
    )
      .map((char) => {
        const code = char.charCodeAt(0);

        return code < 32 || code === 127 ? '_' : char;
      })
      .join('')
      .replace(/[<>:"/\\|?*]/g, '_')
      .trim()
      .replace(/^\.+/, '')
      .trim();

    const suffix = `.${extension}`;

    if (!fileName.toLowerCase().endsWith(suffix)) {
      return fallback;
    }

    const baseName =
      fileName.slice(0, -suffix.length).trim();

    if (!baseName) {
      return fallback;
    }

    return `${Array.from(baseName).slice(0, 120).join('')}${suffix}`;
  }
}