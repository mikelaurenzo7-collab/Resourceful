import { describe, expect, it } from 'vitest';
import { evaluateJourneyC, uploadAloneProvesAcceptance } from './journey-c';
import { formatVerificationOwner } from './verification-task';

describe('journey C launch states', () => {
  it('blocks a deadline promise and checkout when a Cook township window is closed', () => {
    const state = evaluateJourneyC({
      countyFips: '17031',
      township: 'Bloom',
      forumId: 'cook_assessor_smartfile',
      ownershipKind: 'individual',
      sourceVerified: false,
    });

    expect(state.kind).toBe('closed_window');
    if (state.kind !== 'closed_window') return;
    expect(state.checkoutAllowed).toBe(false);
    expect(state.deadlinePromiseAllowed).toBe(false);
    expect(state.closeDate).toBe('2026-12-17');
    expect(state.message).toMatch(/will not promise a current filing deadline/i);
    expect(state.verificationTasks.some((task) => task.topic === 'deadline')).toBe(true);
    expect(state.verificationTasks.every((task) => formatVerificationOwner(task.owner) === 'Unassigned')).toBe(true);
  });

  it('does not offer Board individual-owner self-filing to an entity owner', () => {
    const state = evaluateJourneyC({
      countyFips: '17031',
      township: 'Lake',
      forumId: 'cook_board_individual_owner',
      ownershipKind: 'entity',
    });

    expect(state.kind).toBe('entity_owner');
    if (state.kind !== 'entity_owner') return;
    expect(state.checkoutAllowed).toBe(false);
    expect(state.individualOwnerSelfFilingOffered).toBe(false);
    expect(state.counselReviewRequired).toBe(true);
    expect(state.message).toMatch(/qualified counsel review/i);
    expect(state.message).not.toMatch(/file in your own name/i);
    expect(state.verificationTasks.some((task) => task.topic === 'filing_authority')).toBe(true);
    expect(state.verificationTasks.every((task) => task.owner === null)).toBe(true);
  });

  it('shows a rejected filing as rejected and does not treat an upload as acceptance', () => {
    const state = evaluateJourneyC({
      filingStatus: 'rejected',
      uploadRecorded: true,
      confirmationNumber: null,
    });

    expect(state.kind).toBe('rejected_filing');
    if (state.kind !== 'rejected_filing') return;
    expect(state.accepted).toBe(false);
    expect(state.uploadProvesAcceptance).toBe(false);
    expect(uploadAloneProvesAcceptance(true)).toBe(false);
    expect(state.headline).toMatch(/rejected/i);
    expect(state.headline).not.toMatch(/accepted/i);
    expect(state.verificationTasks[0]?.topic).toBe('filing_correction');
    expect(formatVerificationOwner(state.verificationTasks[0]?.owner)).toBe('Unassigned');
  });

  it('does not invent a named reviewer when no operator is assigned', () => {
    const state = evaluateJourneyC({
      countyFips: '17031',
      township: 'Oak Park',
      forumId: 'cook_board_individual_owner',
      ownershipKind: 'individual',
    });

    expect(state.verificationTasks.length).toBeGreaterThan(0);
    expect(state.verificationTasks.every((task) => task.owner === null)).toBe(true);
    expect(JSON.stringify(state)).not.toMatch(/Jane |John |reviewer name: [A-Z]/);
  });
});
