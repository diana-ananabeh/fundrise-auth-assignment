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

  if (httpErr?.status === 0) {
    return {
      detail: 'Unable to connect to the server.',
      fieldErrors: {},
    };
  }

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
export async function parseBlobProblemDetails(
  error: unknown,
  fallbackOverrides: Partial<Record<number, string>> = {},
): Promise<ParsedApiError> {
  if (!(error instanceof HttpErrorResponse)) {
    return parseProblemDetails(error);
  }

  if (error.status === 0) {
    return {
      detail: 'Unable to connect to the server.',
      fieldErrors: {},
    };
  }

  if (!(error.error instanceof Blob)) {
    return parseProblemDetails(error);
  }

  const fallbackMessages: Record<number, string> = {
    400: 'The receipt is not available.',
    401: 'Your session has expired. Please log in again.',
    403: 'You do not have permission to download this file.',
    404: 'The requested file was not found.',
    500: 'A server error occurred while downloading the file.',
  };

  const fallback: ParsedApiError = {
    detail: fallbackOverrides[error.status] ?? fallbackMessages[error.status] ?? 'Failed to download file.',
    fieldErrors: {},
  };

  try {
    const text = await error.error.text();
    const parsed = JSON.parse(text) as Partial<ProblemDetails>;

    if (!parsed || typeof parsed !== 'object') {
      return fallback;
    }

    const result = parseProblemDetails(
      new HttpErrorResponse({
        status: error.status,
        statusText: error.statusText,
        url: error.url ?? undefined,
        error: parsed,
      }),
    );

    const hasMessage =
      (typeof parsed.detail === 'string' && parsed.detail.trim().length > 0) ||
      (typeof parsed.title === 'string' && parsed.title.trim().length > 0);

    return {
      detail: hasMessage ? result.detail : fallback.detail,
      fieldErrors: result.fieldErrors,
    };
  } catch {
    return fallback;
  }
}
