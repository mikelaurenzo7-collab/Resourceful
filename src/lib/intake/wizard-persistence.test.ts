import { describe, expect, it } from 'vitest';
import {
  WIZARD_STORAGE_KEY,
  clearWizardProgress,
  parseWizardProgress,
  readWizardProgress,
  resolveWizardResumePath,
  writeWizardProgress,
  type StorageLike,
} from './wizard-persistence';

function memoryStorage(initial: Record<string, string> = {}): StorageLike {
  const data = { ...initial };
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

describe('wizard progress persistence', () => {
  it('round-trips answers, step, and path across a simulated refresh', () => {
    const storage = memoryStorage();
    writeWizardProgress(storage, {
      currentStep: 3,
      lastPath: '/start/situation',
      state: { ownerOccupied: true, yearsOwned: '3_to_5', previousAppeal: false },
    });

    const restored = readWizardProgress<{ ownerOccupied: boolean }>(storage);
    expect(restored?.currentStep).toBe(3);
    expect(restored?.lastPath).toBe('/start/situation');
    expect(restored?.state.ownerOccupied).toBe(true);
    expect(storage.getItem(WIZARD_STORAGE_KEY)).toBeTruthy();
  });

  it('resumes a half-finished case when the phone reopens /start', () => {
    expect(resolveWizardResumePath({
      currentPath: '/start',
      savedPath: '/start/evidence',
      hasServiceType: true,
      hasQueryPrefill: false,
    })).toBe('/start/evidence');
  });

  it('does not override a homepage prefill with a stale saved path', () => {
    expect(resolveWizardResumePath({
      currentPath: '/start',
      savedPath: '/start/payment',
      hasServiceType: true,
      hasQueryPrefill: true,
    })).toBeNull();
  });

  it('expires stale progress and ignores corrupt payloads', () => {
    expect(parseWizardProgress('{"version":1}', Date.now())).toBeNull();
    const storage = memoryStorage();
    writeWizardProgress(storage, {
      currentStep: 2,
      lastPath: '/start/property',
      savedAt: Date.now() - (8 * 24 * 60 * 60 * 1000),
      state: { serviceType: 'tax_appeal' },
    });
    expect(readWizardProgress(storage)).toBeNull();
  });

  it('clears both the versioned key and the legacy wizard key', () => {
    const storage = memoryStorage({ wizard: '{"address":true}' });
    writeWizardProgress(storage, {
      currentStep: 2,
      lastPath: '/start/property',
      state: { serviceType: 'tax_appeal' },
    });
    clearWizardProgress(storage);
    expect(storage.getItem(WIZARD_STORAGE_KEY)).toBeNull();
    expect(storage.getItem('wizard')).toBeNull();
  });
});
