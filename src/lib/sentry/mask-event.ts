import { maskPiiText } from '@/lib/utils/pii';

export interface SentryMaskableEvent {
  message?: string;
  exception?: {
    values?: Array<{ value?: string }>;
  };
  breadcrumbs?: Array<{ message?: string }>;
  user?: {
    email?: string;
    username?: string;
    ip_address?: string | null;
  };
}

export function maskSentryEvent<T extends object>(event: T): T {
  const maskable = event as T & SentryMaskableEvent;
  maskable.message = maskPiiText(maskable.message);
  if (maskable.exception?.values) {
    for (const ex of maskable.exception.values) {
      ex.value = maskPiiText(ex.value);
    }
  }
  if (maskable.breadcrumbs) {
    for (const breadcrumb of maskable.breadcrumbs) {
      breadcrumb.message = maskPiiText(breadcrumb.message);
    }
  }
  if (maskable.user) {
    delete maskable.user.email;
    delete maskable.user.username;
    delete maskable.user.ip_address;
  }
  return event;
}
