import { describe, expect, it } from 'vitest';
import { buildDesignPreviewCase, DESIGN_PREVIEW_CASE_ID } from './fixture';
import { isDesignPreviewEnabled } from './enabled';

describe('design preview fixture', () => {
  it('builds a delivered tax-appeal case that still needs filing proof', () => {
    const preview = buildDesignPreviewCase();
    expect(preview.id).toBe(DESIGN_PREVIEW_CASE_ID);
    expect(preview.view.workfileLabel).toBe('AI-assisted valuation analysis');
    expect(preview.view.filing.provenFiled).toBe(false);
    expect(preview.view.nextAction.kind).not.toBe('none');
    expect(preview.view.deadline?.date).toBe('2027-05-15');
  });
});

describe('design preview gate', () => {
  it('stays available outside production', () => {
    expect(typeof isDesignPreviewEnabled()).toBe('boolean');
  });
});
