import { CASE_WORKFILE_LABEL } from '@/lib/cases';

export default function CaseLegalNotice({ compact = false }: { compact?: boolean }) {
  return (
    <p className={`leading-relaxed text-ink-muted ${compact ? 'text-[11px]' : 'text-xs'}`}>
      Unsigned work is an {CASE_WORKFILE_LABEL}, not a certified appraisal. A packet marked ready is not
      filed. Representation is not offered at instant checkout; file in your own name unless authority is
      verified.
    </p>
  );
}
