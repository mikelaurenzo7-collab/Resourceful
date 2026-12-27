/**
 * Utility for masking Personally Identifiable Information (PII).
 * Used by the logger and Sentry payloads.
 */

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE = /(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b/g;

const PII_KEYS = new Set([
  'email',
  'client_email',
  'clientEmail',
  'full_name',
  'fullName',
  'client_name',
  'clientName',
  'name',
  'phone',
  'property_address',
  'propertyAddress',
  'address',
  'line1',
  'street',
]);

/**
 * Mask email addresses anywhere in a string.
 * Returns '[EMAIL]' in place of any matched email pattern.
 */
export function maskEmails(input: string | undefined | null): string | undefined {
  if (!input) return input ?? undefined;
  return input.replace(EMAIL_RE, '[EMAIL]');
}

export function maskPhones(input: string | undefined | null): string | undefined {
  if (!input) return input ?? undefined;
  return input.replace(PHONE_RE, '[PHONE]');
}

export function maskPiiText(input: string | undefined | null): string | undefined {
  return maskPhones(maskEmails(input));
}

function maskKeyValue(key: string, value: unknown): unknown {
  if (typeof value === 'string' && PII_KEYS.has(key)) {
    if (key.toLowerCase().includes('email')) return '[EMAIL]';
    if (key.toLowerCase().includes('phone')) return '[PHONE]';
    if (key.toLowerCase().includes('name')) return '[NAME]';
    return '[ADDRESS]';
  }
  return maskPiiValue(value);
}

export function maskPiiValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return maskPiiText(value) ?? value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => maskPiiValue(entry));
  }
  if (value && typeof value === 'object') {
    if (value instanceof Error) {
      return {
        name: value.name,
        message: maskPiiText(value.message) ?? value.message,
      };
    }
    const masked: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      masked[key] = maskKeyValue(key, entry);
    }
    return masked;
  }
  return value;
}
