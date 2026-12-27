import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, filter, forkJoin, map, of, switchMap } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { LanguageService } from '../../../../core/i18n/language.service';
import type { CampaignListItemResponse } from '../../../../core/models/campaign.models';
import { CampaignCommentsService } from '../../../social/services/campaign-comments.service';
import { CampaignUpdatesService } from '../../../social/services/campaign-updates.service';

interface Story {
  campaign: CampaignListItemResponse;
  kind: string;
  author: string;
  photoUrl: string | null;
  text: string;
  date: string | null;
}

@Component({
  selector: 'app-hw-stories',
  imports: [DatePipe, RouterLink],
  templateUrl: './hw-stories.component.html',
  styleUrl: './hw-stories.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HwStoriesComponent {
  protected readonly i18n = inject(LanguageService);
  private readonly comments = inject(CampaignCommentsService);
  private readonly updates = inject(CampaignUpdatesService);
  readonly campaigns = input.required<CampaignListItemResponse[]>();
  private readonly visible = signal(false);
  protected readonly brokenPhotos = signal<Record<number, boolean>>({});

  protected readonly stories = toSignal(
    toObservable(this.visible).pipe(
      filter(Boolean),
      switchMap(() => forkJoin(this.campaigns().slice(0, 3).map((c) => this.story(c)))),
      takeUntilDestroyed(),
    ),
  );

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        this.visible.set(true);
        return;
      }
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          this.visible.set(true);
          observer.disconnect();
        }
      });
      observer.observe(el);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'FR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  protected onPhotoError(campaignId: number): void {
    this.brokenPhotos.update((prev) => ({ ...prev, [campaignId]: true }));
  }

  private resolvePhotoUrl(raw?: string | null): string | null {
    if (!raw) return null;
    if (/^https?:\/\//i.test(raw)) return raw;
    const apiBase = environment.apiUrl.replace(/\/api\/?$/, '');
    return `${apiBase}${raw.startsWith('/') ? '' : '/'}${raw}`;
  }

  private story(campaign: CampaignListItemResponse) {
    const empty = of({ items: [] });
    return forkJoin({
      c: this.comments.getComments(campaign.id, 1, 1).pipe(catchError(() => empty)),
      u: this.updates.getUpdates(campaign.id, 1, 1).pipe(catchError(() => empty)),
    }).pipe(
      map(({ c, u }): Story => {
        const comment = c.items[0] as { userName: string; userPhotoUrl?: string | null; text: string; createdAt: string } | undefined;
        if (comment) {
          return {
            campaign,
            kind: 'storyComment',
            author: comment.userName,
            photoUrl: this.resolvePhotoUrl(comment.userPhotoUrl),
            text: comment.text,
            date: comment.createdAt,
          };
        }
        const update = u.items[0];
        if (update) {
          return {
            campaign,
            kind: 'storyUpdate',
            author: campaign.ownerName,
            photoUrl: null,
            text: update.text,
            date: update.createdAt,
          };
        }
        return {
          campaign,
          kind: 'storyActivity',
          author: campaign.ownerName,
          photoUrl: null,
          text: campaign.summary,
          date: null,
        };
      }),
    );
  }
}
