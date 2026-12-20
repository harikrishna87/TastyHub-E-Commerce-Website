import crypto from 'crypto';

export const escapeHtml = (value: unknown): string => {
  const str = String(value ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

export const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

export const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

export const isValidEmail = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
};

export const safeStringEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

export const getPublicErrorMessage = (error: unknown, fallback = 'Internal Server Error'): string => {
  if (process.env.NODE_ENV === 'production') {
    return fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};

export const isProductionEnv = (): boolean => process.env.NODE_ENV === 'production';

export const isSafeImageUrl = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
};

export const isValidImageMagicBytes = (buffer: Buffer, mimetype: string): boolean => {
  if (!buffer || buffer.length < 12) return false;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isGif =
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (mimetype === 'image/jpeg') return isJpeg;
  if (mimetype === 'image/png') return isPng;
  if (mimetype === 'image/gif') return isGif;
  if (mimetype === 'image/webp') return isWebp;
  return false;
};

export const sanitizeShippingAddress = (raw: unknown): Record<string, string> | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  const fields = ['fullName', 'phone', 'addressLine1', 'addressLine2', 'city', 'state', 'postalCode', 'country'] as const;
  const result: Record<string, string> = {};
  for (const field of fields) {
    if (src[field] !== undefined && src[field] !== null) {
      if (typeof src[field] !== 'string') return null;
      result[field] = (src[field] as string).trim().slice(0, field === 'phone' ? 25 : field === 'postalCode' ? 20 : 200);
    }
  }
  return result;
};

export const logSecurityEvent = (event: string, details: Record<string, unknown> = {}): void => {
  const safeDetails: Record<string, unknown> = {};
  const redactedKeys = new Set(['password', 'token', 'jwt', 'rememberToken', 'otp', 'resetToken', 'authorization', 'cookie', 'secret', 'apiKey', 'fcmToken']);
  for (const [k, v] of Object.entries(details)) {
    if (redactedKeys.has(k) || k.toLowerCase().includes('password') || k.toLowerCase().includes('token') || k.toLowerCase().includes('secret')) {
      safeDetails[k] = '[REDACTED]';
    } else if (typeof v === 'string' && v.length > 200) {
      safeDetails[k] = v.slice(0, 200) + '...';
    } else {
      safeDetails[k] = v;
    }
  }
  console.warn(JSON.stringify({ level: 'SECURITY', event, timestamp: new Date().toISOString(), ...safeDetails }));
};
