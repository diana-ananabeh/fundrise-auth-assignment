import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, finalize } from 'rxjs';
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
  private readonly jobsService = inject(AdminJobsService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** Currently running job id (disables that button + shows spinner). */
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
          this.toast.showError(detail || 'Failed to queue job.');
          return EMPTY;
        }),
        finalize(() => this.runningJobId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        // 202 Accepted = queued, not finished
        const message =
          res?.message?.trim() ||
          `Job "${jobId}" queued. It will run shortly.`;
        this.toast.showInfo(message);
      });
  }

  protected isRunning(jobId: string): boolean {
    return this.runningJobId() === jobId;
  }
}
