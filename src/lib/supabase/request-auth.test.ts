import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const getUser = vi.fn();
const cookieGetUser = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getUser },
  }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: cookieGetUser },
  }),
}));

describe('customer request auth', () => {
  beforeEach(() => {
    getUser.mockReset();
    cookieGetUser.mockReset();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
  });

  it('extracts a bearer token and ignores partner-looking headers without Bearer', async () => {
    const { extractBearerToken } = await import('./request-auth');
    expect(
      extractBearerToken(
        new Request('http://localhost/api/app/v1/session', {
          headers: { authorization: 'Bearer supabase-access-token' },
        })
      )
    ).toBe('supabase-access-token');
    expect(extractBearerToken(new Request('http://localhost/api/app/v1/session'))).toBeNull();
  });

  it('authenticates a valid bearer access token', async () => {
    getUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'owner@example.com' } },
      error: null,
    });

    const { authenticateAppRequest } = await import('./request-auth');
    const result = await authenticateAppRequest(
      new NextRequest('http://localhost/api/app/v1/session', {
        headers: { authorization: 'Bearer supabase-access-token' },
      })
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.method).toBe('bearer');
      expect(result.user.id).toBe('user-1');
    }
    expect(getUser).toHaveBeenCalledWith('supabase-access-token');
    expect(cookieGetUser).not.toHaveBeenCalled();
  });

  it('rejects partner API keys on the customer app API', async () => {
    const { authenticateAppRequest } = await import('./request-auth');
    const result = await authenticateAppRequest(
      new NextRequest('http://localhost/api/app/v1/session', {
        headers: { authorization: 'Bearer rfl_partner_key' },
      })
    );

    expect(result).toMatchObject({
      ok: false,
      status: 401,
    });
    expect(getUser).not.toHaveBeenCalled();
  });

  it('falls back to the cookie session when no bearer token is present', async () => {
    cookieGetUser.mockResolvedValue({
      data: { user: { id: 'cookie-user', email: 'cookie@example.com' } },
      error: null,
    });

    const { authenticateAppRequest } = await import('./request-auth');
    const result = await authenticateAppRequest(
      new NextRequest('http://localhost/api/app/v1/session')
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.method).toBe('cookie');
      expect(result.user.email).toBe('cookie@example.com');
    }
  });

  it('fails closed when the bearer token is invalid', async () => {
    getUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'invalid JWT' },
    });

    const { authenticateAppRequest } = await import('./request-auth');
    const result = await authenticateAppRequest(
      new NextRequest('http://localhost/api/app/v1/session', {
        headers: { authorization: 'Bearer bad-token' },
      })
    );

    expect(result).toEqual({
      ok: false,
      status: 401,
      error: 'Authentication required',
    });
  });
});
