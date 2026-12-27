import type { CaseFilingView } from '@/lib/cases';

export default function FilingStatusCard({ filing }: { filing: CaseFilingView }) {
  if (filing.proofState === 'not_applicable') return null;

  const rejected = filing.proofState === 'rejected' || filing.status === 'rejected';
  const accepted = filing.accepted;

  return (
    <section
      className={`rounded-file border p-5 ${
        rejected ? 'border-red-700/30 bg-red-50' : 'border-paper-rule bg-paper-raised'
      }`}
    >
      <p className="rf-kicker">Filing status</p>
      <p className="mt-2 font-display text-2xl text-ink">
        {rejected ? 'Rejected' : accepted ? 'Accepted' : 'Not accepted'}
      </p>
      <p className="mt-2 text-sm text-ink-muted">
        {rejected
          ? 'This filing was rejected and needs correction. It is not accepted.'
          : accepted
            ? 'Durable acceptance proof is on record.'
            : 'An upload alone does not prove the authority accepted this filing.'}
      </p>
      {filing.uploadRecorded && !accepted && (
        <p className="mt-3 text-sm text-ink-muted">
          An upload is on file. That upload is not acceptance.
        </p>
      )}
    </section>
  );
}
