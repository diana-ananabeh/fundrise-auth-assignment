
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Progress bar that visually caps at 100% while always showing the true percentage
 * as text (e.g. a 150% funded campaign shows a full bar and the label "150%").
 *
 * FE-09 requirement: the bar stops at 100% but the text shows the real percent.
 */
@Component({
  selector: 'app-progress-bar',
  standalone: true,
  templateUrl: './progress-bar.html',
  styleUrl: './progress-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressBarComponent {
  /**
   * Funding percentage (can be greater than 100).
   * Example: 150 means 150% funded.
   */
  readonly percent = input.required<number>();

  /** Width applied to the fill element, never above 100. */
  protected readonly barWidth = computed(() => {
    const value = this.percent();
    if (value == null || Number.isNaN(value) || value < 0) {
      return 0;
    }
    return Math.min(value, 100);
  });

  /** Rounded integer shown next to / inside the bar. */
  protected readonly displayPercent = computed(() => {
    const value = this.percent();
    if (value == null || Number.isNaN(value)) {
      return 0;
    }
    return Math.round(value);
  });
}
