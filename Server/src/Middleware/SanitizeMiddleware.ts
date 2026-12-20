import { Request, Response, NextFunction } from 'express';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const sanitizeValue = (value: unknown, depth = 0): unknown => {
  if (depth > 10) return undefined;
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeValue(val, depth + 1);
    }
    return clean;
  }
  return value;
};

/**
 * Strips MongoDB operator keys (`$*`), dotted keys, and prototype-pollution keys
 * from request bodies. In Express 5 `req.query` is read-only; routes explicitly
 * validate query parameters before passing them to Mongoose.
 */
export const sanitizeRequestBody = (req: Request, _res: Response, next: NextFunction): void => {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeValue(req.body);
  }
  next();
};
