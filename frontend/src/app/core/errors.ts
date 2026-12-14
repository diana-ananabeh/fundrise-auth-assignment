import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup } from '@angular/forms';
import { ProblemDetails } from './models/problem-details';

export interface ParsedApiError {
  detail: string;
  fieldErrors: Record<string, string[]>;
}

function lowerFirst(key: string): string {
  return key ? key.charAt(0).toLowerCase() + key.slice(1) : key;
}

export function parseProblemDetails(error: unknown): ParsedApiError {
  const httpErr = error instanceof HttpErrorResponse ? error : null;
  const body = (httpErr?.error ?? {}) as Partial<ProblemDetails>;

  const detail =
    typeof body.detail === 'string' && body.detail.trim().length > 0
      ? body.detail
      : typeof body.title === 'string' && body.title.trim().length > 0
        ? body.title
        : httpErr?.message || 'An unexpected error occurred.';

  const fieldErrors: Record<string, string[]> = {};
  if (body.errors && typeof body.errors === 'object') {
    for (const [key, messages] of Object.entries(body.errors)) {
      if (Array.isArray(messages) && messages.length > 0) {
        fieldErrors[lowerFirst(key)] = messages;
      }
    }
  }

  return { detail, fieldErrors };
}

export function applyFieldErrors(form: FormGroup, fieldErrors: Record<string, string[]>): void {
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const control = form.get(key);
    if (control && messages.length > 0) {
      control.setErrors({ ...(control.errors ?? {}), server: messages[0] });
      control.markAsTouched();
    }
  }
}

export async function parseBlobProblemDetails(err: HttpErrorResponse): Promise<ParsedApiError> {
  if (err.error instanceof Blob) {
    try {
      const text = await err.error.text();
      const parsed = JSON.parse(text) as Partial<ProblemDetails>;
      return parseProblemDetails(
        new HttpErrorResponse({
          status: err.status,
          statusText: err.statusText,
          url: err.url ?? undefined,
          error: parsed
        })
      );
    } catch {
      return { detail: 'Failed to download file.', fieldErrors: {} };
    }
  }
  return parseProblemDetails(err);
}
