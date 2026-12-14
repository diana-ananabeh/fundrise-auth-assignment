import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';

export type StateMessageVariant = 'loading' | 'empty' | 'error';

/** Consistent loading, empty and error feedback for pages and tables. */
@Component({
  selector: 'app-state-message',
  standalone: true,
  templateUrl: './state-message.html',
  styleUrl: './state-message.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StateMessageComponent {
  readonly variant = input.required<StateMessageVariant>();
  readonly title = input('');
  readonly message = input('');
  readonly showRetry = input(false);
  readonly retryText = input('Try again');

  readonly retry = output<void>();

  protected readonly defaultTitle = computed(() => {
    switch (this.variant()) {
      case 'loading':
        return 'Loading';
      case 'empty':
        return 'Nothing here yet';
      case 'error':
        return 'Something went wrong';
      default:
        return '';
    }
  });

  protected readonly defaultMessage = computed(() => {
    switch (this.variant()) {
      case 'loading':
        return 'Please wait while we load the information.';
      case 'empty':
        return 'There is no information to display right now.';
      case 'error':
        return 'We could not load this information. Please try again.';
      default:
        return '';
    }
  });

  protected readonly iconClass = computed(() => {
    switch (this.variant()) {
      case 'loading':
        return 'bi-arrow-repeat';
      case 'empty':
        return 'bi-inbox';
      case 'error':
        return 'bi-exclamation-circle';
      default:
        return '';
    }
  });
}
