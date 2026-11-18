/**
 * Small fetch wrapper: JSON in/out, bearer access token kept in memory only,
 * and a single shared refresh (via the httpOnly cookie) when the access token expires.
 */

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = 'ERROR',
  ) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;
let onSessionLost: (() => void) | null = null;

export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const setSessionLostHandler = (fn: () => void) => {
  onSessionLost = fn;
};

async function parseError(res: Response): Promise<HttpError> {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string; code?: string } } | null;
  const msg = body?.error?.message ?? (res.status >= 500 ? 'The server is unavailable. Please try again.' : 'Request failed');
  return new HttpError(res.status, msg, body?.error?.code);
}

/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<string | null> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(async (res) => {
      if (!res.ok) return null;
      const body = (await res.json()) as { accessToken: string };
      accessToken = body.accessToken;
      return accessToken;
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

interface Options extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Return the raw Response (for file downloads). */
  raw?: boolean;
}

export async function http<T = unknown>(path: string, opts: Options = {}, retried = false): Promise<T> {
  const { body, raw, headers, ...rest } = opts;
  const isForm = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    ...rest,
    credentials: 'same-origin',
    headers: {
      ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  }).catch(() => {
    throw new HttpError(0, 'Could not reach the server. Check your connection.', 'NETWORK');
  });

  if (res.status === 401 && !retried && !path.startsWith('/auth/login')) {
    if (await refreshSession()) return http<T>(path, opts, true);
    onSessionLost?.();
  }
  if (!res.ok) throw await parseError(res);
  if (raw) return res as unknown as T;
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(p: string, o?: Options) => http<T>(p, { ...o, method: 'GET' }),
  post: <T>(p: string, body?: unknown, o?: Options) => http<T>(p, { ...o, method: 'POST', body }),
  put: <T>(p: string, body?: unknown, o?: Options) => http<T>(p, { ...o, method: 'PUT', body }),
  patch: <T>(p: string, body?: unknown, o?: Options) => http<T>(p, { ...o, method: 'PATCH', body }),
  del: <T>(p: string, o?: Options) => http<T>(p, { ...o, method: 'DELETE' }),
};

/** Upload with progress (fetch has no upload progress events). */
export function uploadForm<T>(path: string, form: FormData, onProgress: (pct: number) => void): Promise<T> {
  const send = (token: string | null) =>
    new Promise<{ status: number; body: unknown }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api${path}`);
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
      xhr.onload = () => {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(xhr.responseText);
        } catch {
          /* empty body */
        }
        resolve({ status: xhr.status, body: parsed });
      };
      xhr.onerror = () => reject(new HttpError(0, 'Could not reach the server. Check your connection.', 'NETWORK'));
      xhr.send(form);
    });

  return (async () => {
    let r = await send(accessToken);
    if (r.status === 401 && (await refreshSession())) r = await send(accessToken);
    if (r.status >= 200 && r.status < 300) return r.body as T;
    const err = (r.body as { error?: { message?: string; code?: string } } | null)?.error;
    throw new HttpError(r.status, err?.message ?? 'Upload failed', err?.code);
  })();
}
