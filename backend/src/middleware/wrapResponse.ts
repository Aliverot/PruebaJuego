import { Request, Response, NextFunction } from 'express';

/**
 * Middleware to wrap all successful JSON responses in { success: true, data: ... }
 * and error responses in { success: false, error: ... }
 */
export function wrapResponse(_req: Request, res: Response, next: NextFunction): void {
  const originalJson = res.json.bind(res);

  res.json = function (body: unknown) {
    // If already wrapped, pass through
    if (body && typeof body === 'object' && 'success' in (body as Record<string, unknown>)) {
      return originalJson(body);
    }

    // If error response
    if (res.statusCode >= 400) {
      const errorBody = body as Record<string, unknown> | undefined;
      return originalJson({
        success: false,
        error: errorBody?.error || errorBody?.message || 'Unknown error',
      });
    }

    // Success response
    return originalJson({
      success: true,
      data: body,
    });
  };

  next();
}
