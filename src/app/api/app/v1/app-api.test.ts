import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const authenticateAppRequest = vi.fn();
const listOwnedCases = vi.fn();
const loadOwnedCaseDetail = vi.fn();
const loadOwnedReport = vi.fn();

vi.mock('@/lib/rate-limit', () => ({
  applyRateLimit: async () => null,
}));

vi.mock('@/lib/logger', () => ({
  apiLogger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/supabase/request-auth', () => ({
  authenticateAppRequest: (...args: unknown[]) => authenticateAppRequest(...args),
}));

vi.mock('@/lib/app-api/load-case', () => ({
  listOwnedCases: (...args: unknown[]) => listOwnedCases(...args),
  loadOwnedCaseDetail: (...args: unknown[]) => loadOwnedCaseDetail(...args),
  loadOwnedReport: (...args: unknown[]) => loadOwnedReport(...args),
  loadCaseFilingProof: vi.fn(),
}));

const ownerAuth = {
  ok: true as const,
  method: 'cookie' as const,
  user: { id: 'user-1', email: 'owner@example.com' },
  supabase: {},
};

describe('customer app API auth and ownership', () => {
  beforeEach(() => {
    authenticateAppRequest.mockReset();
    listOwnedCases.mockReset();
    loadOwnedCaseDetail.mockReset();
    loadOwnedReport.mockReset();
  });

  it('returns the cookie session for GET /api/app/v1/session', async () => {
    authenticateAppRequest.mockResolvedValue(ownerAuth);
    const { GET } = await import('./session/route');
    const response = await GET(new NextRequest('http://localhost/api/app/v1/session'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      user: { id: 'user-1', email: 'owner@example.com' },
      auth: { method: 'cookie' },
    });
  });

  it('returns the bearer session for GET /api/app/v1/session', async () => {
    authenticateAppRequest.mockResolvedValue({ ...ownerAuth, method: 'bearer' });
    const { GET } = await import('./session/route');
    const response = await GET(
      new NextRequest('http://localhost/api/app/v1/session', {
        headers: { authorization: 'Bearer supabase-access-token' },
      })
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.auth.method).toBe('bearer');
  });

  it('rejects unauthenticated case list requests', async () => {
    authenticateAppRequest.mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Authentication required',
    });
    const { GET } = await import('./cases/route');
    const response = await GET(new NextRequest('http://localhost/api/app/v1/cases'));

    expect(response.status).toBe(401);
    expect(listOwnedCases).not.toHaveBeenCalled();
  });

  it('lists cases for an authenticated owner', async () => {
    authenticateAppRequest.mockResolvedValue(ownerAuth);
    listOwnedCases.mockResolvedValue([
      {
        id: 'case-1',
        next_action: { code: 'file_appeal' },
      },
    ]);

    const { GET } = await import('./cases/route');
    const response = await GET(new NextRequest('http://localhost/api/app/v1/cases'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.cases).toHaveLength(1);
    expect(listOwnedCases).toHaveBeenCalledWith(ownerAuth);
  });

  it('returns 403 when the authenticated user does not own the case', async () => {
    authenticateAppRequest.mockResolvedValue(ownerAuth);
    loadOwnedCaseDetail.mockResolvedValue({
      status: 403,
      error: 'Not authorized to view this case',
    });

    const { GET } = await import('./cases/[id]/route');
    const response = await GET(new NextRequest('http://localhost/api/app/v1/cases/case-2'), {
      params: Promise.resolve({ id: 'case-2' }),
    });
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toContain('Not authorized');
  });

  it('returns the mapped next action for an owned case', async () => {
    authenticateAppRequest.mockResolvedValue({ ...ownerAuth, method: 'bearer' });
    loadOwnedCaseDetail.mockResolvedValue({
      detail: {
        id: 'case-1',
        filed_with_proof: false,
        deadline: { date: null, rule: null, confidence: 'unverified' },
        next_action: {
          code: 'record_filing_proof',
          title: 'Record filing proof',
          description: 'Date and method alone do not mark this appeal filed.',
        },
      },
    });

    const { GET } = await import('./cases/[id]/next-action/route');
    const response = await GET(
      new NextRequest('http://localhost/api/app/v1/cases/case-1/next-action', {
        headers: { authorization: 'Bearer supabase-access-token' },
      }),
      { params: Promise.resolve({ id: 'case-1' }) }
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.next_action.code).toBe('record_filing_proof');
    expect(body.filed_with_proof).toBe(false);
  });
});
