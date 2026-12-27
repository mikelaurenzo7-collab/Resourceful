interface CaseStatusStripProps {
  where: string;
  nextAction: string;
  deadline: string;
  evidence: string;
  happensNext: string;
}

const ITEMS: Array<{ key: keyof CaseStatusStripProps; label: string }> = [
  { key: 'where', label: 'Where is my case' },
  { key: 'nextAction', label: 'Next action' },
  { key: 'deadline', label: 'Deadline' },
  { key: 'evidence', label: 'Evidence missing' },
  { key: 'happensNext', label: 'What happens next' },
];

export default function CaseStatusStrip(props: CaseStatusStripProps) {
  return (
    <section
      className="grid gap-2 rounded-file border border-paper-rule bg-paper-raised p-3 sm:grid-cols-5"
      aria-label="Case status"
    >
      {ITEMS.map((item) => (
        <div key={item.key} className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-dark">{item.label}</p>
          <p className="mt-1 text-sm font-medium leading-snug text-ink sm:line-clamp-2">{props[item.key]}</p>
        </div>
      ))}
    </section>
  );
}
