-- Separate Cook County Assessor SmartFile and Board of Review
-- individual-owner self-filing records. Checkout stays closed until a
-- named reviewer signs each forum and the closing time zone is verified.

create table if not exists public.jurisdiction_forum_rules (
  forum_id text primary key,
  county_fips text not null,
  tax_year integer not null,
  filing_authority text not null,
  filing_channel text not null,
  form_name text not null,
  form_url text not null,
  phone text,
  evidence_requirements text[] not null default '{}',
  authority_notes text[] not null default '{}',
  source_urls text[] not null default '{}',
  rules_effective_date date not null,
  verified_date date not null,
  named_reviewer text,
  time_zone_verified boolean not null default false,
  closing_hour text,
  checkout_allowed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jurisdiction_forum_rules_checkout_closed
    check (checkout_allowed = false or (named_reviewer is not null and time_zone_verified = true))
);

create table if not exists public.jurisdiction_township_windows (
  forum_id text not null references public.jurisdiction_forum_rules(forum_id) on delete cascade,
  township text not null,
  status text not null,
  notice_date date,
  open_date date,
  close_date date,
  evidence_deadline date,
  primary key (forum_id, township),
  constraint jurisdiction_township_windows_status
    check (status in ('open', 'closed', 'unpublished', 'pre_file'))
);

alter table public.jurisdiction_forum_rules enable row level security;
alter table public.jurisdiction_township_windows enable row level security;

insert into public.jurisdiction_forum_rules (
  forum_id, county_fips, tax_year, filing_authority, filing_channel, form_name, form_url,
  phone, evidence_requirements, authority_notes, source_urls, rules_effective_date,
  verified_date, named_reviewer, time_zone_verified, closing_hour, checkout_allowed
) values
(
  'cook_assessor_smartfile',
  '17031',
  2026,
  'Cook County Assessor',
  'https://www.cookcountyassessoril.gov/online-appeals',
  'SmartFile electronic complaint',
  'https://www.cookcountyassessoril.gov/forms',
  '(312) 443-7550',
  array[
    'Estimated fair market value',
    'Valuation evidence sufficient for the argument',
    'Sale disclosure within two years of the January 1 lien date',
    'Comparable sales with PIN when used'
  ],
  array[
    'Owner-guided SmartFile means the owner files.',
    'Assessor filing is optional and is not a prerequisite for a Board of Review complaint.'
  ],
  array[
    'https://prodassets.cookcountyassessoril.gov/s3fs-public/event/2026%20Appeal%20Rules%20-3.13.2026.pdf',
    'https://www.cookcountyassessoril.gov/assessment-calendar-and-deadlines',
    'https://www.cookcountyassessoril.gov/online-appeals'
  ],
  '2026-03-13',
  '2026-12-27',
  null,
  false,
  null,
  false
),
(
  'cook_board_individual_owner',
  '17031',
  2026,
  'Cook County Board of Review',
  'https://appeals.cookcountyboardofreview.com/',
  '2026 Real Estate Assessed Valuation Complaint',
  'https://www.cookcountyboardofreview.com/sites/g/files/ywwepo261/files/document/file/2026-08/2026%20Complaint%20form.pdf',
  '(312) 603-5542',
  array[
    'Brief',
    'Color photo of the front of the subject taken within the previous twelve months',
    'Purchase disclosure within three years of the lien date'
  ],
  array[
    'Only licensed attorneys and individual taxpayers representing themselves may practice before the Board.',
    'An owner may file at the Board even after an Assessor reduction.'
  ],
  array[
    'https://www.cookcountyboardofreview.com/sites/g/files/ywwepo261/files/document/file/2026-07/CCBOR%20Rules%202026-Word%20Links.pdf',
    'https://www.cookcountyboardofreview.com/sites/g/files/ywwepo261/files/document/file/2026-08/2026TOWNSHIPOPEN-CLOSE.pdf',
    'https://appeals.cookcountyboardofreview.com/'
  ],
  '2026-07-27',
  '2026-12-27',
  null,
  false,
  null,
  false
)
on conflict (forum_id) do nothing;

insert into public.jurisdiction_township_windows (
  forum_id, township, status, notice_date, open_date, close_date, evidence_deadline
) values
('cook_assessor_smartfile', 'Norwood Park', 'closed', '2026-04-13', null, '2026-05-26', null),
('cook_assessor_smartfile', 'Rogers Park', 'closed', '2026-04-17', null, '2026-06-01', null),
('cook_assessor_smartfile', 'River Forest', 'closed', '2026-04-20', null, '2026-06-02', null),
('cook_assessor_smartfile', 'Evanston', 'closed', '2026-04-22', null, '2026-06-04', null),
('cook_assessor_smartfile', 'Riverside', 'closed', '2026-04-24', null, '2026-06-08', null),
('cook_assessor_smartfile', 'Oak Park', 'closed', '2026-05-06', null, '2026-06-18', null),
('cook_assessor_smartfile', 'New Trier', 'closed', '2026-05-07', null, '2026-06-22', null),
('cook_assessor_smartfile', 'Berwyn', 'closed', '2026-05-20', null, '2026-07-06', null),
('cook_assessor_smartfile', 'Lakeview', 'closed', '2026-05-28', null, '2026-07-13', null),
('cook_assessor_smartfile', 'Palos', 'closed', '2026-06-03', null, '2026-07-17', null),
('cook_assessor_smartfile', 'Maine', 'closed', '2026-06-05', null, '2026-07-21', null),
('cook_assessor_smartfile', 'Cicero', 'closed', '2026-06-17', null, '2026-07-31', null),
('cook_assessor_smartfile', 'Elk Grove', 'closed', '2026-06-22', null, '2026-08-04', null),
('cook_assessor_smartfile', 'Stickney', 'closed', '2026-06-29', null, '2026-08-12', null),
('cook_assessor_smartfile', 'West Chicago', 'closed', '2026-07-10', null, '2026-08-21', null),
('cook_assessor_smartfile', 'Lyons', 'closed', '2026-07-23', null, '2026-09-03', null),
('cook_assessor_smartfile', 'Northfield', 'closed', '2026-07-24', null, '2026-09-04', null),
('cook_assessor_smartfile', 'Barrington', 'closed', '2026-08-11', null, '2026-09-23', null),
('cook_assessor_smartfile', 'Bremen', 'closed', '2026-08-12', null, '2026-09-24', null),
('cook_assessor_smartfile', 'Lemont', 'closed', '2026-08-17', null, '2026-09-29', null),
('cook_assessor_smartfile', 'Calumet', 'closed', '2026-08-20', null, '2026-10-02', null),
('cook_assessor_smartfile', 'Hyde Park', 'closed', '2026-08-26', null, '2026-10-08', null),
('cook_assessor_smartfile', 'Leyden', 'closed', '2026-08-31', null, '2026-10-14', null),
('cook_assessor_smartfile', 'Worth', 'closed', '2026-09-01', null, '2026-10-15', null),
('cook_assessor_smartfile', 'Wheeling', 'closed', '2026-09-09', null, '2026-10-22', null),
('cook_assessor_smartfile', 'Proviso', 'closed', '2026-09-14', null, '2026-10-27', null),
('cook_assessor_smartfile', 'Lake', 'closed', '2026-09-16', null, '2026-10-29', null),
('cook_assessor_smartfile', 'Palatine', 'closed', '2026-09-22', null, '2026-11-04', null),
('cook_assessor_smartfile', 'Orland', 'closed', '2026-09-24', null, '2026-11-06', null),
('cook_assessor_smartfile', 'Jefferson', 'closed', '2026-09-29', null, '2026-11-12', null),
('cook_assessor_smartfile', 'Schaumburg', 'closed', '2026-10-06', null, '2026-11-19', null),
('cook_assessor_smartfile', 'Thornton', 'closed', '2026-10-08', null, '2026-11-23', null),
('cook_assessor_smartfile', 'North Chicago', 'closed', '2026-10-09', null, '2026-11-24', null),
('cook_assessor_smartfile', 'Niles', 'closed', '2026-10-20', null, '2026-12-03', null),
('cook_assessor_smartfile', 'Rich', 'closed', '2026-10-21', null, '2026-12-04', null),
('cook_assessor_smartfile', 'Hanover', 'closed', '2026-10-22', null, '2026-12-07', null),
('cook_assessor_smartfile', 'South Chicago', 'closed', '2026-10-30', null, '2026-12-15', null),
('cook_assessor_smartfile', 'Bloom', 'closed', '2026-11-03', null, '2026-12-17', null),
('cook_board_individual_owner', 'Lake', 'open', null, '2026-12-01', '2026-12-30', '2027-01-09'),
('cook_board_individual_owner', 'Leyden', 'open', null, '2026-12-01', '2026-12-30', '2027-01-09'),
('cook_board_individual_owner', 'Proviso', 'open', null, '2026-12-01', '2026-12-30', '2027-01-09'),
('cook_board_individual_owner', 'Wheeling', 'open', null, '2026-12-01', '2026-12-30', '2027-01-09'),
('cook_board_individual_owner', 'Worth', 'open', null, '2026-12-01', '2026-12-30', '2027-01-09'),
('cook_board_individual_owner', 'Bloom', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Hanover', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Jefferson', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Niles', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'North Chicago', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Orland', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Palatine', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Rich', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Schaumburg', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'South Chicago', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Thornton', 'pre_file', null, null, null, null),
('cook_board_individual_owner', 'Barrington', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Berwyn', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Bremen', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Calumet', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Cicero', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Elk Grove', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Evanston', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Hyde Park', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Lake View', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Lemont', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Lyons', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Maine', 'closed', null, null, null, null),
('cook_board_individual_owner', 'New Trier', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Northfield', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Norwood Park', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Oak Park', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Palos', 'closed', null, null, null, null),
('cook_board_individual_owner', 'River Forest', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Riverside', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Rogers Park', 'closed', null, null, null, null),
('cook_board_individual_owner', 'Stickney', 'closed', null, null, null, null),
('cook_board_individual_owner', 'West Chicago', 'closed', null, null, null, null)
on conflict (forum_id, township) do nothing;
