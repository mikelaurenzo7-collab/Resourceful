-- Validate intake owner-statement constraints added NOT VALID in migration 036.

alter table public.reports
  validate constraint reports_years_owned_range_valid;

alter table public.reports
  validate constraint reports_previous_appeal_year_valid;

alter table public.reports
  validate constraint reports_previous_appeal_outcome_valid;

alter table public.reports
  validate constraint reports_owner_occupied_area_pct_valid;

alter table public.reports
  validate constraint reports_occupancy_pct_valid;

alter table public.reports
  validate constraint reports_vacancy_pct_valid;

alter table public.reports
  validate constraint reports_unit_count_nonnegative;

alter table public.reports
  validate constraint reports_tenant_count_nonnegative;

alter table public.reports
  validate constraint reports_occupied_unit_count_nonnegative;

alter table public.reports
  validate constraint reports_vacant_unit_count_nonnegative;

alter table public.reports
  validate constraint reports_intake_facts_source_type_valid;

alter table public.reports
  validate constraint reports_intake_facts_verification_state_valid;
