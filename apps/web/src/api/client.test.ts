import { apiFetch, ApiError } from './client';

afterEach(() => vi.unstubAllGlobals());

test('sends credentials and parses JSON', async () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  expect(await apiFetch('/api/me')).toEqual({ ok: true });
  expect(fetchMock).toHaveBeenCalledWith('/api/me', expect.objectContaining({ credentials: 'include' }));
});

test('throws ApiError with status and body on non-2xx', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'nope' }), { status: 409 })));
  const err = await apiFetch('/api/me').catch((e) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect(err).toMatchObject({ status: 409, body: { error: 'nope' } });
});

test('returns undefined for 204', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 204 })));
  expect(await apiFetch('/api/auth/logout', { method: 'POST' })).toBeUndefined();
});
