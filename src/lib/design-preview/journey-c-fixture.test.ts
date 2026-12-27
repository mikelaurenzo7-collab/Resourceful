import { describe, expect, it } from 'vitest';
import { buildJourneyCPreviewCase } from './journey-c-fixture';

describe('journey C preview fixtures', () => {
  it('blocks a closed Bloom Assessor window without promising a deadline', () => {
    const preview = buildJourneyCPreviewCase('closed-window');
    expect(preview.journey.kind).toBe('closed_window');
    expect(preview.view.deadline?.date).toBeNull();
    expect(preview.view.nextAction.kind).toBe('window_closed');
    expect(preview.view.timeline.find((step) => step.id === 'payment')?.title).toBe('Payment not collected');
    expect(preview.checkoutClosed).toBe(true);
    expect(preview.view.verificationTasks[0]?.owner).toBeNull();
  });

  it('routes an entity Board owner to counsel review', () => {
    const preview = buildJourneyCPreviewCase('entity-owner');
    expect(preview.journey.kind).toBe('entity_owner');
    expect(preview.view.nextAction.title).toMatch(/counsel/i);
    expect(preview.view.nextAction.description).not.toMatch(/self-filing is available/i);
    expect(preview.view.timeline.find((step) => step.id === 'payment')?.title).toBe('Payment not collected');
  });

  it('shows a rejected filing as rejected after an upload', () => {
    const preview = buildJourneyCPreviewCase('rejected-filing');
    expect(preview.view.filing.proofState).toBe('rejected');
    expect(preview.view.filing.accepted).toBe(false);
    expect(preview.view.filing.uploadRecorded).toBe(true);
    expect(preview.journey.kind).toBe('rejected_filing');
  });
});
