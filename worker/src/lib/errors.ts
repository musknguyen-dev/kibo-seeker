import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ZodError } from 'zod';

export class ApiError extends Error {
  constructor(
    public status: ContentfulStatusCode,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const err = (status: ContentfulStatusCode, code: string, message: string, details?: unknown) =>
  new ApiError(status, code, message, details);

export function errorBody(code: string, message: string, details?: unknown) {
  return { error: details === undefined ? { code, message } : { code, message, details } };
}

export function handleError(e: unknown, c: Context) {
  if (e instanceof ApiError) {
    return c.json(errorBody(e.code, e.message, e.details), e.status);
  }
  if (e instanceof ZodError) {
    return c.json(
      errorBody(
        'VALIDATION_ERROR',
        'Invalid input',
        e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      ),
      400,
    );
  }
  console.error('Unhandled error', e);
  return c.json(errorBody('INTERNAL', 'Something went wrong'), 500);
}
