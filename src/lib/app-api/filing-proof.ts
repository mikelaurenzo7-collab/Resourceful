import { isFiledOrLater, isFilingMethod } from '@/lib/outcomes/lifecycle';

export const FILING_RECEIPT_CAPTION = 'filing_receipt';
export const FILING_PROOF_NOTES_PREFIX = 'filing_proof:';

export interface DurableFilingProof {
  confirmationNumber: string | null;
  receiptStoragePath: string | null;
}

export interface FilingProofRecord extends DurableFilingProof {
  filedAt: string | null;
  filingMethod: string | null;
  filingStatus: string | null;
}

export function normalizeConfirmationNumber(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 120) : null;
}

export function hasDurableFilingProof(proof: DurableFilingProof): boolean {
  return Boolean(proof.confirmationNumber || proof.receiptStoragePath);
}

export function parseFilingProofNotes(notes: string | null | undefined): DurableFilingProof {
  if (!notes || !notes.startsWith(FILING_PROOF_NOTES_PREFIX)) {
    return { confirmationNumber: null, receiptStoragePath: null };
  }

  try {
    const parsed = JSON.parse(notes.slice(FILING_PROOF_NOTES_PREFIX.length)) as {
      confirmation_number?: unknown;
      receipt_storage_path?: unknown;
    };
    return {
      confirmationNumber: normalizeConfirmationNumber(parsed.confirmation_number),
      receiptStoragePath:
        typeof parsed.receipt_storage_path === 'string' && parsed.receipt_storage_path.trim()
          ? parsed.receipt_storage_path.trim()
          : null,
    };
  } catch {
    return { confirmationNumber: null, receiptStoragePath: null };
  }
}

export function serializeFilingProofNotes(proof: DurableFilingProof): string {
  return `${FILING_PROOF_NOTES_PREFIX}${JSON.stringify({
    confirmation_number: proof.confirmationNumber,
    receipt_storage_path: proof.receiptStoragePath,
  })}`;
}

export function isAppealFiledWithProof(record: FilingProofRecord): boolean {
  return (
    isFiledOrLater(record.filingStatus) &&
    Boolean(record.filedAt) &&
    isFilingMethod(record.filingMethod) &&
    hasDurableFilingProof(record)
  );
}

export function validateAppFilingProof(input: {
  filedAt: unknown;
  filingMethod: unknown;
  confirmationNumber: unknown;
  hasReceipt: boolean;
  now?: Date;
}): { valid: boolean; error?: string; filedAt?: string; filingMethod?: string; confirmationNumber?: string | null } {
  if (typeof input.filedAt !== 'string' || Number.isNaN(Date.parse(input.filedAt))) {
    return { valid: false, error: 'Filing date must be a valid ISO date string.' };
  }

  const now = input.now ?? new Date();
  const latestAllowed = now.getTime() + 24 * 60 * 60 * 1000;
  if (new Date(input.filedAt).getTime() > latestAllowed) {
    return { valid: false, error: 'Filing date cannot be in the future.' };
  }

  if (!isFilingMethod(input.filingMethod)) {
    return {
      valid: false,
      error: 'Filing method must be one of: online, email, mail, in_person.',
    };
  }

  const confirmationNumber = normalizeConfirmationNumber(input.confirmationNumber);
  if (!confirmationNumber && !input.hasReceipt) {
    return {
      valid: false,
      error:
        'Date and method alone do not mark an appeal filed. Record a confirmation number or upload a receipt.',
    };
  }

  return {
    valid: true,
    filedAt: input.filedAt,
    filingMethod: input.filingMethod,
    confirmationNumber,
  };
}
