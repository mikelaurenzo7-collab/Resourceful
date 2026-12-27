/**
 * Local design preview only. Never enable this against production data.
 * The fixture routes render a realistic case file when live credentials are missing.
 */
export function isDesignPreviewEnabled(): boolean {
  if (process.env.RESOURCEFUL_DESIGN_PREVIEW === '1') return true;
  if (process.env.NODE_ENV === 'production') return false;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  return (
    supabaseUrl.length === 0 ||
    supabaseUrl.includes('placeholder') ||
    supabaseUrl.includes('ci-placeholder')
  );
}
