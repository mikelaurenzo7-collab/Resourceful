import {
  formatVerificationOwner,
  type VerificationTask,
} from '@/lib/jurisdiction/verification-task';

const URGENCY_LABEL: Record<VerificationTask['urgency'], string> = {
  critical: 'Critical',
  high: 'High',
  normal: 'Normal',
};

export default function VerificationTaskCard({ task }: { task: VerificationTask }) {
  return (
    <section className="rounded-file border border-amber-700/30 bg-amber-50 p-5">
      <p className="rf-kicker">Verification task</p>
      <h2 className="mt-2 font-display text-2xl text-ink">{task.title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">{task.detail}</p>
      <dl className="mt-4 grid gap-2 text-sm text-ink">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-muted">Owner</dt>
          <dd>{formatVerificationOwner(task.owner)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-muted">Urgency</dt>
          <dd>{URGENCY_LABEL[task.urgency]}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Follow-up</dt>
          <dd className="mt-1">{task.followUp}</dd>
        </div>
      </dl>
    </section>
  );
}
