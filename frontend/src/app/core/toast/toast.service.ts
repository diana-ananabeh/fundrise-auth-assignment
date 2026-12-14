import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  type: ToastType;
  text: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<ToastMessage[]>([]);

  showSuccess(text: string, durationMs = 4000): void {
    this.add('success', text, durationMs);
  }

  showError(text: string, durationMs = 5000): void {
    this.add('error', text, durationMs);
  }

  showInfo(text: string, durationMs = 4000): void {
    this.add('info', text, durationMs);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private add(type: ToastType, text: string, durationMs: number): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, type, text }]);
    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }
}
