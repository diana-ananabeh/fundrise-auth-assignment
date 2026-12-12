/**
 * ASP.NET Core ProblemDetails / ValidationProblemDetails shape
 * returned by the global exception handler and FluentValidation.
 */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  /** Field-level validation errors (ValidationProblemDetails). */
  errors?: Record<string, string[]>;
  [key: string]: unknown;
}
