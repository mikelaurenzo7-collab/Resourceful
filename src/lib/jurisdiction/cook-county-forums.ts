export const COOK_COUNTY_FIPS = '17031';
export const COOK_RULES_VERIFIED_DATE = '2026-12-27';

export type CookForumId = 'cook_assessor_smartfile' | 'cook_board_individual_owner';
export type CookTownshipWindowStatus = 'open' | 'closed' | 'unpublished' | 'pre_file';

export interface CookOfficialSource {
  label: string;
  url: string;
  effectiveDate: string | null;
}

export interface CookTownshipWindow {
  township: string;
  status: CookTownshipWindowStatus;
  noticeDate: string | null;
  openDate: string | null;
  closeDate: string | null;
  evidenceDeadline: string | null;
}

export interface CookForumRecord {
  forumId: CookForumId;
  countyFips: typeof COOK_COUNTY_FIPS;
  taxYear: 2026;
  filingAuthority: string;
  filingChannel: string;
  formName: string;
  formUrl: string;
  phone: string | null;
  evidenceRequirements: string[];
  authorityNotes: string[];
  sources: CookOfficialSource[];
  rulesEffectiveDate: string;
  verifiedDate: typeof COOK_RULES_VERIFIED_DATE;
  namedReviewer: null;
  timeZoneVerified: false;
  closingHour: null;
  checkoutAllowed: false;
  townshipWindows: CookTownshipWindow[];
}

export interface CookDeadlineResolution {
  allowed: boolean;
  forumId: CookForumId;
  township: string;
  status: CookTownshipWindowStatus | 'unknown_township';
  closeDate: string | null;
  message: string;
}

const ASSESSOR_SOURCES: CookOfficialSource[] = [
  {
    label: 'CCAO 2026 Appeal Rules PDF',
    url: 'https://prodassets.cookcountyassessoril.gov/s3fs-public/event/2026%20Appeal%20Rules%20-3.13.2026.pdf',
    effectiveDate: '2026-03-13',
  },
  {
    label: 'CCAO official appeal rules page',
    url: 'https://www.cookcountyassessoril.gov/official-appeal-rules-cook-county-assessor',
    effectiveDate: '2026-03-13',
  },
  {
    label: 'CCAO Assessment & Appeal Calendar',
    url: 'https://www.cookcountyassessoril.gov/assessment-calendar-and-deadlines',
    effectiveDate: '2026-12-23',
  },
  {
    label: 'CCAO online appeals',
    url: 'https://www.cookcountyassessoril.gov/online-appeals',
    effectiveDate: null,
  },
];

const BOARD_SOURCES: CookOfficialSource[] = [
  {
    label: 'CCBOR 2026 rules PDF',
    url: 'https://www.cookcountyboardofreview.com/sites/g/files/ywwepo261/files/document/file/2026-07/CCBOR%20Rules%202026-Word%20Links.pdf',
    effectiveDate: '2026-07-27',
  },
  {
    label: 'CCBOR 2026 dates PDF',
    url: 'https://www.cookcountyboardofreview.com/sites/g/files/ywwepo261/files/document/file/2026-08/2026TOWNSHIPOPEN-CLOSE.pdf',
    effectiveDate: '2026-08-01',
  },
  {
    label: 'CCBOR portal',
    url: 'https://appeals.cookcountyboardofreview.com/',
    effectiveDate: '2026-12-27',
  },
  {
    label: 'CCBOR 2026 complaint form',
    url: 'https://www.cookcountyboardofreview.com/sites/g/files/ywwepo261/files/document/file/2026-08/2026%20Complaint%20form.pdf',
    effectiveDate: '2026-08-01',
  },
];

function assessorWindow(
  township: string,
  noticeDate: string,
  closeDate: string,
): CookTownshipWindow {
  return {
    township,
    status: 'closed',
    noticeDate,
    openDate: null,
    closeDate,
    evidenceDeadline: null,
  };
}

function boardWindow(
  township: string,
  status: CookTownshipWindowStatus,
  openDate: string | null,
  closeDate: string | null,
  evidenceDeadline: string | null = null,
): CookTownshipWindow {
  return {
    township,
    status,
    noticeDate: null,
    openDate,
    closeDate,
    evidenceDeadline,
  };
}

const ASSESSOR_WINDOWS: CookTownshipWindow[] = [
  assessorWindow('Norwood Park', '2026-04-13', '2026-05-26'),
  assessorWindow('Rogers Park', '2026-04-17', '2026-06-01'),
  assessorWindow('River Forest', '2026-04-20', '2026-06-02'),
  assessorWindow('Evanston', '2026-04-22', '2026-06-04'),
  assessorWindow('Riverside', '2026-04-24', '2026-06-08'),
  assessorWindow('Oak Park', '2026-05-06', '2026-06-18'),
  assessorWindow('New Trier', '2026-05-07', '2026-06-22'),
  assessorWindow('Berwyn', '2026-05-20', '2026-07-06'),
  assessorWindow('Lakeview', '2026-05-28', '2026-07-13'),
  assessorWindow('Palos', '2026-06-03', '2026-07-17'),
  assessorWindow('Maine', '2026-06-05', '2026-07-21'),
  assessorWindow('Cicero', '2026-06-17', '2026-07-31'),
  assessorWindow('Elk Grove', '2026-06-22', '2026-08-04'),
  assessorWindow('Stickney', '2026-06-29', '2026-08-12'),
  assessorWindow('West Chicago', '2026-07-10', '2026-08-21'),
  assessorWindow('Lyons', '2026-07-23', '2026-09-03'),
  assessorWindow('Northfield', '2026-07-24', '2026-09-04'),
  assessorWindow('Barrington', '2026-08-11', '2026-09-23'),
  assessorWindow('Bremen', '2026-08-12', '2026-09-24'),
  assessorWindow('Lemont', '2026-08-17', '2026-09-29'),
  assessorWindow('Calumet', '2026-08-20', '2026-10-02'),
  assessorWindow('Hyde Park', '2026-08-26', '2026-10-08'),
  assessorWindow('Leyden', '2026-08-31', '2026-10-14'),
  assessorWindow('Worth', '2026-09-01', '2026-10-15'),
  assessorWindow('Wheeling', '2026-09-09', '2026-10-22'),
  assessorWindow('Proviso', '2026-09-14', '2026-10-27'),
  assessorWindow('Lake', '2026-09-16', '2026-10-29'),
  assessorWindow('Palatine', '2026-09-22', '2026-11-04'),
  assessorWindow('Orland', '2026-09-24', '2026-11-06'),
  assessorWindow('Jefferson', '2026-09-29', '2026-11-12'),
  assessorWindow('Schaumburg', '2026-10-06', '2026-11-19'),
  assessorWindow('Thornton', '2026-10-08', '2026-11-23'),
  assessorWindow('North Chicago', '2026-10-09', '2026-11-24'),
  assessorWindow('Niles', '2026-10-20', '2026-12-03'),
  assessorWindow('Rich', '2026-10-21', '2026-12-04'),
  assessorWindow('Hanover', '2026-10-22', '2026-12-07'),
  assessorWindow('South Chicago', '2026-10-30', '2026-12-15'),
  assessorWindow('Bloom', '2026-11-03', '2026-12-17'),
];

const BOARD_WINDOWS: CookTownshipWindow[] = [
  boardWindow('Lake', 'open', '2026-12-01', '2026-12-30', '2027-01-09'),
  boardWindow('Leyden', 'open', '2026-12-01', '2026-12-30', '2027-01-09'),
  boardWindow('Proviso', 'open', '2026-12-01', '2026-12-30', '2027-01-09'),
  boardWindow('Wheeling', 'open', '2026-12-01', '2026-12-30', '2027-01-09'),
  boardWindow('Worth', 'open', '2026-12-01', '2026-12-30', '2027-01-09'),
  boardWindow('Bloom', 'pre_file', null, null),
  boardWindow('Hanover', 'pre_file', null, null),
  boardWindow('Jefferson', 'pre_file', null, null),
  boardWindow('Niles', 'pre_file', null, null),
  boardWindow('North Chicago', 'pre_file', null, null),
  boardWindow('Orland', 'pre_file', null, null),
  boardWindow('Palatine', 'pre_file', null, null),
  boardWindow('Rich', 'pre_file', null, null),
  boardWindow('Schaumburg', 'pre_file', null, null),
  boardWindow('South Chicago', 'pre_file', null, null),
  boardWindow('Thornton', 'pre_file', null, null),
  boardWindow('Barrington', 'closed', null, null),
  boardWindow('Berwyn', 'closed', null, null),
  boardWindow('Bremen', 'closed', null, null),
  boardWindow('Calumet', 'closed', null, null),
  boardWindow('Cicero', 'closed', null, null),
  boardWindow('Elk Grove', 'closed', null, null),
  boardWindow('Evanston', 'closed', null, null),
  boardWindow('Hyde Park', 'closed', null, null),
  boardWindow('Lake View', 'closed', null, null),
  boardWindow('Lemont', 'closed', null, null),
  boardWindow('Lyons', 'closed', null, null),
  boardWindow('Maine', 'closed', null, null),
  boardWindow('New Trier', 'closed', null, null),
  boardWindow('Northfield', 'closed', null, null),
  boardWindow('Norwood Park', 'closed', null, null),
  boardWindow('Oak Park', 'closed', null, null),
  boardWindow('Palos', 'closed', null, null),
  boardWindow('River Forest', 'closed', null, null),
  boardWindow('Riverside', 'closed', null, null),
  boardWindow('Rogers Park', 'closed', null, null),
  boardWindow('Stickney', 'closed', null, null),
  boardWindow('West Chicago', 'closed', null, null),
];

export const COOK_ASSESSOR_SMARTFILE_FORUM: CookForumRecord = {
  forumId: 'cook_assessor_smartfile',
  countyFips: COOK_COUNTY_FIPS,
  taxYear: 2026,
  filingAuthority: 'Cook County Assessor',
  filingChannel: 'https://www.cookcountyassessoril.gov/online-appeals',
  formName: 'SmartFile electronic complaint',
  formUrl: 'https://www.cookcountyassessoril.gov/forms',
  phone: '(312) 443-7550',
  evidenceRequirements: [
    'Estimated fair market value',
    'Valuation evidence sufficient for the argument',
    'Sale disclosure within two years of the January 1 lien date',
    'Comparable sales with PIN when used',
  ],
  authorityNotes: [
    'Owner-guided SmartFile means the owner files.',
    'Assessor filing is optional and is not a prerequisite for a Board of Review complaint.',
    'No attorney is required at the Assessor, including for LLCs. That rule does not apply to the Board.',
  ],
  sources: ASSESSOR_SOURCES,
  rulesEffectiveDate: '2026-03-13',
  verifiedDate: COOK_RULES_VERIFIED_DATE,
  namedReviewer: null,
  timeZoneVerified: false,
  closingHour: null,
  checkoutAllowed: false,
  townshipWindows: ASSESSOR_WINDOWS,
};

export const COOK_BOARD_INDIVIDUAL_OWNER_FORUM: CookForumRecord = {
  forumId: 'cook_board_individual_owner',
  countyFips: COOK_COUNTY_FIPS,
  taxYear: 2026,
  filingAuthority: 'Cook County Board of Review',
  filingChannel: 'https://appeals.cookcountyboardofreview.com/',
  formName: '2026 Real Estate Assessed Valuation Complaint',
  formUrl: 'https://www.cookcountyboardofreview.com/sites/g/files/ywwepo261/files/document/file/2026-08/2026%20Complaint%20form.pdf',
  phone: '(312) 603-5542',
  evidenceRequirements: [
    'Brief',
    'Color photo of the front of the subject taken within the previous twelve months',
    'Purchase disclosure within three years of the lien date',
    'Hearing request at filing when a hearing is requested',
  ],
  authorityNotes: [
    'Only licensed attorneys and individual taxpayers representing themselves may practice before the Board.',
    'Entity-owned property requires an attorney.',
    'An owner may file at the Board even after an Assessor reduction.',
  ],
  sources: BOARD_SOURCES,
  rulesEffectiveDate: '2026-07-27',
  verifiedDate: COOK_RULES_VERIFIED_DATE,
  namedReviewer: null,
  timeZoneVerified: false,
  closingHour: null,
  checkoutAllowed: false,
  townshipWindows: BOARD_WINDOWS,
};

export const COOK_FORUM_RECORDS: CookForumRecord[] = [
  COOK_ASSESSOR_SMARTFILE_FORUM,
  COOK_BOARD_INDIVIDUAL_OWNER_FORUM,
];

function normalizeTownship(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getCookTownshipNames(): string[] {
  const names = new Set<string>();
  for (const forum of COOK_FORUM_RECORDS) {
    for (const window of forum.townshipWindows) {
      names.add(window.township);
    }
  }
  return [...names].sort((left, right) => left.localeCompare(right, 'en'));
}

export function getCookForumRecord(forumId: CookForumId): CookForumRecord {
  const record = COOK_FORUM_RECORDS.find((forum) => forum.forumId === forumId);
  if (!record) {
    throw new Error(`Unknown Cook County forum: ${forumId}`);
  }
  return record;
}

export function findCookTownshipWindow(
  forumId: CookForumId,
  township: string,
): CookTownshipWindow | null {
  const needle = normalizeTownship(township);
  return (
    getCookForumRecord(forumId).townshipWindows.find(
      (window) => normalizeTownship(window.township) === needle,
    ) ?? null
  );
}

export function resolveCookDeadlinePromise(input: {
  forumId: CookForumId;
  township: string;
}): CookDeadlineResolution {
  const window = findCookTownshipWindow(input.forumId, input.township);
  if (!window) {
    return {
      allowed: false,
      forumId: input.forumId,
      township: input.township,
      status: 'unknown_township',
      closeDate: null,
      message:
        'Resourceful does not have a township-specific window for this Cook County forum. No filing deadline is promised.',
    };
  }

  if (window.status === 'closed' || window.status === 'unpublished' || window.status === 'pre_file') {
    return {
      allowed: false,
      forumId: input.forumId,
      township: window.township,
      status: window.status,
      closeDate: window.closeDate,
      message:
        window.status === 'closed'
          ? 'This township filing window is closed. Resourceful will not promise a current filing deadline.'
          : 'This township has no published open and close dates. Resourceful will not invent a filing deadline.',
    };
  }

  if (!window.closeDate) {
    return {
      allowed: false,
      forumId: input.forumId,
      township: window.township,
      status: window.status,
      closeDate: null,
      message:
        'This township window is missing a published close date. Resourceful will not promise a filing deadline.',
    };
  }

  return {
    allowed: true,
    forumId: input.forumId,
    township: window.township,
    status: window.status,
    closeDate: window.closeDate,
    message: `Published close date for ${window.township}: ${window.closeDate}. Checkout remains closed until a named reviewer signs the forum rules and the closing time zone is verified.`,
  };
}

export function evaluateCookForumCheckout(now = new Date()): {
  allowed: false;
  code: 'JURISDICTION_UNVERIFIED';
  message: string;
  retryable: true;
  blockers: string[];
} {
  const blockers = [
    'Cook County Assessor SmartFile and Board of Review individual-owner self-filing are stored as separate forums, and checkout stays closed for both.',
    'No named reviewer has signed either forum record.',
    'Closing hour and time zone remain unverified on the official deadline pages.',
    'Every 2026 Assessor township window is closed.',
    'Board of Review windows are township-specific; closed and unpublished windows cannot support a deadline promise.',
  ];

  const verifiedAt = new Date(`${COOK_RULES_VERIFIED_DATE}T00:00:00Z`);
  if (Number.isNaN(verifiedAt.getTime()) || verifiedAt.getTime() > now.getTime() + 24 * 60 * 60 * 1000) {
    blockers.push('The Cook County forum verification date is invalid.');
  }

  return {
    allowed: false,
    code: 'JURISDICTION_UNVERIFIED',
    message:
      'Cook County checkout stays closed for Assessor SmartFile and Board of Review individual-owner self-filing. The forums are stored separately, but a named reviewer has not signed the rules and the closing time zone is unverified. No payment was collected.',
    retryable: true,
    blockers,
  };
}

export function isStaleCookCountyRule(lastVerifiedDate: string | null | undefined, now = new Date()): boolean {
  if (!lastVerifiedDate) return true;
  const verifiedAt = new Date(lastVerifiedDate);
  if (Number.isNaN(verifiedAt.getTime())) return true;
  const ageDays = Math.floor((now.getTime() - verifiedAt.getTime()) / (24 * 60 * 60 * 1000));
  return ageDays > 180;
}
