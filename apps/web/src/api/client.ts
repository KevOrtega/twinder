export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API responded ${status}`);
  }

  /** The API's `{ error: '...' }` code, if any. */
  get code(): string | undefined {
    const b = this.body as { error?: unknown } | null;
    return typeof b?.error === 'string' ? b.error : undefined;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, { ...init, credentials: 'include' });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const body: unknown = text ? JSON.parse(text) : undefined;
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

export function jsonBody(data: unknown): RequestInit {
  return { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) };
}
