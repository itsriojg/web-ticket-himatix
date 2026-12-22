import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ValidationError } from '../utils/errors';

type Source = 'body' | 'query' | 'params';

export function validate(schema: ZodTypeAny, source: Source = 'body'): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      next(
        new ValidationError(
          'Data yang dikirim tidak valid.',
          result.error.issues.map((issue) => ({
            field: issue.path.join('.') || source,
            message: issue.message,
          })),
        ),
      );
      return;
    }

    req.validatedBySource = { ...req.validatedBySource, [source]: result.data };
    req.validated = result.data;
    next();
  };
}

export function getValidated<T>(req: Request, source: Source = 'body'): T {
  return (req.validatedBySource?.[source] ?? req.validated) as T;
}
