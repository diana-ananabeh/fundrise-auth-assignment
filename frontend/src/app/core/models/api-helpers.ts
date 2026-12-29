import { HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';

/**
 * Turns a relative API asset path into a full URL using environment.apiOrigin.
 * - Empty / null / undefined → null
 * - Already absolute (http:// or https://) → returned as-is
 * - Relative paths (e.g. `/uploads/...` or `uploads/...`) → prefixed with apiOrigin
 */
export function resolveApiAssetUrl(
  path: string | null | undefined
): string | null {
  if (path == null) {
    return null;
  }

  const trimmed = path.trim();
  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const origin = environment.apiOrigin.replace(/\/$/, '');
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${origin}${normalized}`;
}

/**
 * Builds HttpParams for GET requests, omitting null, undefined, and empty-string values.
 * Boolean `false` and number `0` are kept.
 */
export function buildHttpParams(
  filters: Record<string, string | number | boolean | null | undefined>
): HttpParams {
  let params = new HttpParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === 'string' && value.trim() === '') {
      continue;
    }
    params = params.set(key, String(value));
  }

  return params;
}
