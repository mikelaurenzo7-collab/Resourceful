const PIPELINE_STAGE_NUMBERS: Record<string, number> = {
  'stage-1-data': 1,
  'stage-2-comps': 2,
  'stage-3-income': 3,
  'stage-4-photos': 4,
  'stage-5-narratives': 5,
  'stage-6-filing': 6,
  'stage-7-pdf': 7,
};

/**
 * Convert the stored pipeline stage name into the numeric index used by
 * customer progress mapping. Unknown values fail closed to null.
 */
export function parsePipelineStageNumber(
  stage: string | number | null | undefined
): number | null {
  if (stage == null || stage === '') return null;
  if (typeof stage === 'number') {
    return Number.isFinite(stage) ? stage : null;
  }

  const named = PIPELINE_STAGE_NUMBERS[stage];
  if (named != null) return named;

  const numbered = stage.match(/^stage-(\d+)/);
  if (numbered) {
    const value = Number(numbered[1]);
    return Number.isFinite(value) ? value : null;
  }

  const asNumber = Number(stage);
  return Number.isFinite(asNumber) ? asNumber : null;
}
