export interface OwnableReport {
  user_id: string | null;
  client_email: string | null;
}

export interface AppAuthUser {
  id: string;
  email?: string | null;
}

export function normalizeEmail(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? '';
}

/**
 * Same ownership rule as the existing customer report APIs and RLS:
 * match user_id when present, otherwise match client_email.
 */
export function isReportOwner(report: OwnableReport, user: AppAuthUser): boolean {
  if (report.user_id) {
    return report.user_id === user.id;
  }

  const userEmail = normalizeEmail(user.email);
  const reportEmail = normalizeEmail(report.client_email);
  return Boolean(userEmail) && userEmail === reportEmail;
}
