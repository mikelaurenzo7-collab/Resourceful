// Brand wordmark. Renders "Resourceful" with a gold case-file mark.

export default function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 tracking-tight ${className}`}>
      <span
        className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-gold/70 bg-gold/10 text-[11px] font-bold text-gold"
        aria-hidden="true"
      >
        R
      </span>
      <span className="font-semibold text-cream">Resourceful</span>
    </span>
  );
}

export const BRAND_NAME = 'Resourceful';
