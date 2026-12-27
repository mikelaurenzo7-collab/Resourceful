-- Expand filing_status so a rejected filing can be stored as rejected.
-- decision_pending, closed, and authorization_required are already used in
-- application lifecycle code and belong on the same constraint.

ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_filing_status_check;
ALTER TABLE reports ADD CONSTRAINT reports_filing_status_check
  CHECK (filing_status IS NULL OR filing_status IN (
    'not_started',
    'ready_to_file',
    'guided_ready',
    'authorization_required',
    'filed',
    'rejected',
    'hearing_scheduled',
    'decision_pending',
    'closed',
    'resolved_win',
    'resolved_loss',
    'withdrawn'
  ));
