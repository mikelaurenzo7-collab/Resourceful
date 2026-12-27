import { CASE_WORKFILE_LABEL } from '@/lib/cases';

export default function CaseLegalNotice({
  compact = false,
  counselReviewRequired = false,
}: {
  compact?: boolean;
  counselReviewRequired?: boolean;
}) {
  return (
    <p className={`leading-relaxed text-ink-muted ${compact ? 'text-[11px]' : 'text-xs'}`}>
      Unsigned work is an {CASE_WORKFILE_LABEL}, not a certified appraisal. A packet marked ready is not
      filed.{' '}
      {counselReviewRequired
        ? 'Individual-owner self-filing is not offered for this entity owner. Qualified counsel review is required, and checkout stays closed.'
        : 'Representation is not offered at instant checkout; file in your own name unless authority is verified.'}
    </p>
  );
}
