-- Persist intake owner statements collected in the wizard.
-- These facts remain labeled as owner statements until independently verified.
-- They are not written into additional_notes.

alter table public.reports
  add column if not exists owner_occupied boolean,
  add column if not exists owner_occupied_area_pct numeric,
  add column if not exists years_owned_range text,
  add column if not exists previous_appeal boolean,
  add column if not exists previous_appeal_year text,
  add column if not exists previous_appeal_outcome text,
  add column if not exists previous_appeal_reference text,
  add column if not exists previous_appeal_evidence_available boolean,
  add column if not exists occupancy_pct numeric,
  add column if not exists vacancy_pct numeric,
  add column if not exists occupancy_effective_date date,
  add column if not exists unit_count integer,
  add column if not exists tenant_count integer,
  add column if not exists occupied_unit_count integer,
  add column if not exists vacant_unit_count integer,
  add column if not exists rent_roll_available boolean,
  add column if not exists lease_evidence_available boolean,
  add column if not exists homestead_exemption_claimed boolean,
  add column if not exists recent_purchase_price_available boolean,
  add column if not exists inspection_scope text,
  add column if not exists inspection_date date,
  add column if not exists inspection_access_limitations text,
  add column if not exists retrospective_condition_evidence_available boolean,
  add column if not exists intake_facts_source_type text,
  add column if not exists intake_facts_verification_state text,
  add column if not exists evidence_readiness jsonb;

alter table public.reports
  drop constraint if exists reports_years_owned_range_valid,
  add constraint reports_years_owned_range_valid
    check (
      years_owned_range is null or years_owned_range in (
        'less_than_1',
        '1_to_3',
        '3_to_5',
        '5_to_10',
        '10_plus'
      )
    ) not valid,
  drop constraint if exists reports_previous_appeal_year_valid,
  add constraint reports_previous_appeal_year_valid
    check (
      previous_appeal_year is null or previous_appeal_year ~ '^\d{4}$'
    ) not valid,
  drop constraint if exists reports_previous_appeal_outcome_valid,
  add constraint reports_previous_appeal_outcome_valid
    check (
      previous_appeal_outcome is null or previous_appeal_outcome in (
        'reduced',
        'denied',
        'withdrawn',
        'pending',
        'unknown'
      )
    ) not valid,
  drop constraint if exists reports_owner_occupied_area_pct_valid,
  add constraint reports_owner_occupied_area_pct_valid
    check (
      owner_occupied_area_pct is null
      or (owner_occupied_area_pct >= 0 and owner_occupied_area_pct <= 100)
    ) not valid,
  drop constraint if exists reports_occupancy_pct_valid,
  add constraint reports_occupancy_pct_valid
    check (
      occupancy_pct is null or (occupancy_pct >= 0 and occupancy_pct <= 100)
    ) not valid,
  drop constraint if exists reports_vacancy_pct_valid,
  add constraint reports_vacancy_pct_valid
    check (
      vacancy_pct is null or (vacancy_pct >= 0 and vacancy_pct <= 100)
    ) not valid,
  drop constraint if exists reports_unit_count_nonnegative,
  add constraint reports_unit_count_nonnegative
    check (unit_count is null or unit_count >= 0) not valid,
  drop constraint if exists reports_tenant_count_nonnegative,
  add constraint reports_tenant_count_nonnegative
    check (tenant_count is null or tenant_count >= 0) not valid,
  drop constraint if exists reports_occupied_unit_count_nonnegative,
  add constraint reports_occupied_unit_count_nonnegative
    check (occupied_unit_count is null or occupied_unit_count >= 0) not valid,
  drop constraint if exists reports_vacant_unit_count_nonnegative,
  add constraint reports_vacant_unit_count_nonnegative
    check (vacant_unit_count is null or vacant_unit_count >= 0) not valid,
  drop constraint if exists reports_intake_facts_source_type_valid,
  add constraint reports_intake_facts_source_type_valid
    check (
      intake_facts_source_type is null
      or intake_facts_source_type = 'owner_statement'
    ) not valid,
  drop constraint if exists reports_intake_facts_verification_state_valid,
  add constraint reports_intake_facts_verification_state_valid
    check (
      intake_facts_verification_state is null
      or intake_facts_verification_state in ('unverified', 'verified')
    ) not valid;
