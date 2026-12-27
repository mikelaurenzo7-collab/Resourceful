export const WIZARD_STORAGE_KEY = 'resourceful.wizard.v1';
export const WIZARD_STORAGE_VERSION = 1;
export const WIZARD_STORAGE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const WIZARD_PATHS = [
  '/start',
  '/start/property',
  '/start/situation',
  '/start/evidence',
  '/start/payment',
  '/start/photos',
] as const;

export type WizardPath = (typeof WIZARD_PATHS)[number];

export interface WizardProgressSnapshot<TState> {
  version: number;
  savedAt: number;
  currentStep: number;
  lastPath: string;
  state: TState;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function isWizardPath(path: string): path is WizardPath {
  return (WIZARD_PATHS as readonly string[]).includes(path);
}

export function parseWizardProgress<TState>(
  raw: string | null,
  now = Date.now(),
): WizardProgressSnapshot<TState> | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<WizardProgressSnapshot<TState>>;
    if (parsed.version !== WIZARD_STORAGE_VERSION) return null;
    if (typeof parsed.savedAt !== 'number' || now - parsed.savedAt > WIZARD_STORAGE_MAX_AGE_MS) {
      return null;
    }
    if (!parsed.state || typeof parsed.state !== 'object') return null;
    if (typeof parsed.currentStep !== 'number' || parsed.currentStep < 1) return null;
    if (typeof parsed.lastPath !== 'string' || !isWizardPath(parsed.lastPath)) return null;

    return {
      version: WIZARD_STORAGE_VERSION,
      savedAt: parsed.savedAt,
      currentStep: parsed.currentStep,
      lastPath: parsed.lastPath,
      state: parsed.state,
    };
  } catch {
    return null;
  }
}

export function readWizardProgress<TState>(
  storage: StorageLike | null | undefined,
  now = Date.now(),
): WizardProgressSnapshot<TState> | null {
  if (!storage) return null;
  return parseWizardProgress<TState>(storage.getItem(WIZARD_STORAGE_KEY), now)
    ?? parseWizardProgress<TState>(storage.getItem('wizard'), now);
}

export function writeWizardProgress<TState>(
  storage: StorageLike | null | undefined,
  snapshot: Omit<WizardProgressSnapshot<TState>, 'version' | 'savedAt'> & { savedAt?: number },
): void {
  if (!storage) return;

  const payload: WizardProgressSnapshot<TState> = {
    version: WIZARD_STORAGE_VERSION,
    savedAt: snapshot.savedAt ?? Date.now(),
    currentStep: snapshot.currentStep,
    lastPath: isWizardPath(snapshot.lastPath) ? snapshot.lastPath : '/start',
    state: snapshot.state,
  };

  storage.setItem(WIZARD_STORAGE_KEY, JSON.stringify(payload));
  storage.setItem('wizard', JSON.stringify(snapshot.state));
}

export function clearWizardProgress(storage: StorageLike | null | undefined): void {
  if (!storage) return;
  storage.removeItem(WIZARD_STORAGE_KEY);
  storage.removeItem('wizard');
}

export function resolveWizardResumePath(input: {
  currentPath: string;
  savedPath: string | null;
  hasServiceType: boolean;
  hasQueryPrefill: boolean;
}): string | null {
  if (!input.savedPath || !isWizardPath(input.savedPath)) return null;
  if (input.currentPath !== '/start') return null;
  if (!input.hasServiceType) return null;
  if (input.hasQueryPrefill) return null;
  if (input.savedPath === '/start') return null;
  return input.savedPath;
}

export function browserStorages(): StorageLike[] {
  if (typeof window === 'undefined') return [];
  const storages: StorageLike[] = [];
  try {
    storages.push(window.localStorage);
  } catch {
    // Private-mode browsers can throw on localStorage access.
  }
  try {
    storages.push(window.sessionStorage);
  } catch {
    // Ignore sessionStorage access failures and keep going.
  }
  return storages;
}

export function readBrowserWizardProgress<TState>(now = Date.now()): WizardProgressSnapshot<TState> | null {
  for (const storage of browserStorages()) {
    const snapshot = readWizardProgress<TState>(storage, now);
    if (snapshot) return snapshot;
  }

  if (typeof window === 'undefined') return null;
  try {
    const legacy = window.sessionStorage.getItem('wizard');
    if (!legacy) return null;
    const state = JSON.parse(legacy) as TState & {
      reportId?: string | null;
      clientSecret?: string | null;
      address?: unknown;
      serviceType?: unknown;
    };
    const lastPath = state.reportId
      ? '/start/photos'
      : state.address
        ? '/start/situation'
        : state.serviceType
          ? '/start/property'
          : '/start';
    return {
      version: WIZARD_STORAGE_VERSION,
      savedAt: now,
      currentStep: lastPath === '/start/photos' ? 6 : lastPath === '/start/situation' ? 3 : lastPath === '/start/property' ? 2 : 1,
      lastPath,
      state,
    };
  } catch {
    return null;
  }
}

export function writeBrowserWizardProgress<TState>(
  snapshot: Omit<WizardProgressSnapshot<TState>, 'version' | 'savedAt'> & { savedAt?: number },
): void {
  for (const storage of browserStorages()) {
    writeWizardProgress(storage, snapshot);
  }
}

export function clearBrowserWizardProgress(): void {
  for (const storage of browserStorages()) {
    clearWizardProgress(storage);
  }
}
