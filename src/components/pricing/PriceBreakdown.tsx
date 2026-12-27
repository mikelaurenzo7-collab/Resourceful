import { formatPrice, type PriceBreakdown as PriceBreakdownValues } from '@/config/pricing';

interface PriceBreakdownProps {
  breakdown: PriceBreakdownValues;
  tone?: 'navy' | 'paper';
}

export default function PriceBreakdown({ breakdown, tone = 'navy' }: PriceBreakdownProps) {
  const label = tone === 'paper' ? 'text-ink-muted' : 'text-cream/55';
  const value = tone === 'paper' ? 'text-ink' : 'text-cream';
  const due = tone === 'paper' ? 'text-gold-dark' : 'text-gold';

  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex items-baseline justify-between gap-4">
        <dt className={label}>Base price</dt>
        <dd className={`font-medium ${value}`}>{formatPrice(breakdown.baseCents)}</dd>
      </div>
      {breakdown.hasTaxBillDiscount && (
        <div className="flex items-baseline justify-between gap-4">
          <dt className={label}>Tax-bill discount, 15%</dt>
          <dd className={`font-medium ${value}`}>-{formatPrice(breakdown.discountCents)}</dd>
        </div>
      )}
      <div className="flex items-baseline justify-between gap-4 border-t border-current/10 pt-1.5">
        <dt className={`font-semibold ${value}`}>Amount due</dt>
        <dd className={`font-display text-2xl ${due}`}>{formatPrice(breakdown.dueCents)}</dd>
      </div>
    </dl>
  );
}
