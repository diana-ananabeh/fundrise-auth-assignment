import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, finalize } from 'rxjs';

import { LanguageService } from '../../../../core/i18n/language.service';
import { parseProblemDetails } from '../../../../core/errors';
import { ToastService } from '../../../../core/toast/toast.service';

import {
  AdminJobId,
  AdminJobsService,
} from '../../services/admin-jobs.service';

interface AdminJobDef {
  id: AdminJobId;
  title: string;
  description: string;
}

@Component({
  selector: 'app-jobs',
  standalone: true,
  templateUrl: './jobs.component.html',
  styleUrl: './jobs.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobsComponent {
  readonly i18n = inject(LanguageService);

  private readonly jobsService = inject(AdminJobsService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly runningJobId = signal<string | null>(null);

  readonly jobs: AdminJobDef[] = [
    {
      id: 'close-ended-campaigns',
      title: 'Close ended campaigns',
      description:
        'Marks campaigns whose end date has passed as Closed and runs the related settlement flow.',
    },
    {
      id: 'ending-soon',
      title: 'Ending-soon notifications',
      description:
        'Sends reminder notifications to backers and owners of campaigns that end soon.',
    },
    {
      id: 'cleanup-pending-pledges',
      title: 'Cleanup pending pledges',
      description:
        'Releases expired pending pledges that never completed payment authorization.',
    },
  ];

  jobTitle(job: AdminJobDef): string {
    const key = `jobs.${job.id}.title`;
    const translated = this.i18n.t(key);

    return translated === key ? job.title : translated;
  }

  jobDescription(job: AdminJobDef): string {
    const key = `jobs.${job.id}.description`;
    const translated = this.i18n.t(key);

    return translated === key ? job.description : translated;
  }

  protected trigger(jobId: AdminJobId): void {
    if (this.runningJobId() !== null) {
      return;
    }

    this.runningJobId.set(jobId);

    this.jobsService
      .trigger(jobId)
      .pipe(
        catchError((err: unknown) => {
          const { detail } = parseProblemDetails(err);

          this.toast.showError(
            detail || this.i18n.t('jobs.queueError'),
          );

          return EMPTY;
        }),
        finalize(() => this.runningJobId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((response) => {
        const job = this.jobs.find(
          (item) => item.id === jobId,
        );

        const localizedMessage = this.i18n.format(
          'jobs.queued',
          {
            name: job ? this.jobTitle(job) : jobId,
          },
        );

        // HTTP 202 means queued, not completed.
        const message =
          this.i18n.lang() === 'ar'
            ? localizedMessage
            : response?.message?.trim() || localizedMessage;

        this.toast.showInfo(message);
      });
  }

  protected isRunning(jobId: string): boolean {
    return this.runningJobId() === jobId;
  }
}