import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { Database, Report } from '@/types/database';

const migration = readFileSync(
  path.join(process.cwd(), 'supabase/migrations/039_county_rules_rls.sql'),
  'utf8',
);

describe('county_rules access rules', () => {
  it('enables row-level security and limits access to admins', () => {
    expect(migration).toMatch(/alter table public\.county_rules enable row level security/i);
    expect(migration).toMatch(/Admins can read county rules/);
    expect(migration).toMatch(/Admins can insert county rules/);
    expect(migration).toMatch(/Admins can update county rules/);
    expect(migration).toMatch(/Admins can delete county rules/);
    expect(migration).toMatch(/admin_users where user_id = auth\.uid\(\)/);
    expect(migration).not.toMatch(/using\s*\(\s*true\s*\)/i);
  });

  it('includes previously missing schema types', () => {
    const reportClaim: Pick<Report, 'outcome_followup_claimed_at'> = {
      outcome_followup_claimed_at: null,
    };
    const tables: Array<keyof Database['public']['Tables']> = [
      'calibration_entries',
      'calibration_params',
      'rate_limit_entries',
      'county_rules',
    ];

    expect(reportClaim.outcome_followup_claimed_at).toBeNull();
    expect(tables).toHaveLength(4);
  });
});
