import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

/** Validates a request body, answering 400 { error: 'validation', issues } on failure. */
export function parseBody<S extends z.ZodType>(schema: S, body: unknown): z.infer<S> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException({
      error: 'validation',
      issues: result.error.issues.map((i) => ({ path: i.path, message: i.message })),
    });
  }
  return result.data;
}
