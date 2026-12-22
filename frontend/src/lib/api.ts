import { ApiError, type ErrorDetail } from './errors';
import type { ApiFailure, ApiSuccess, PaginationMeta } from '../types/api';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api/v1';
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

type QueryValue = string | number | boolean | undefined | null;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function toApiError(payload: unknown, status: number): ApiError {
  const failure = payload as ApiFailure | null;
  if (failure && failure.success === false && failure.error) {
    return new ApiError(
      status,
      failure.error.code ?? 'INTERNAL_ERROR',
      failure.error.message ?? 'Terjadi kesalahan pada server.',
      (failure.error.details as ErrorDetail[]) ?? [],
    );
  }
  return new ApiError(status, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.');
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
  query?: Record<string, QueryValue>,
): Promise<T> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const response = await fetch(buildUrl(path, query), {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    body,
    signal: options.signal,
  });

  const payload = await parseBody(response);
  if (!response.ok) {
    throw toApiError(payload, response.status);
  }
  if (response.status === 204 || payload === null) {
    return undefined as T;
  }
  return (payload as ApiSuccess<T>).data;
}

async function requestWithMeta<T>(
  path: string,
  options: RequestOptions = {},
  query?: Record<string, QueryValue>,
): Promise<{ data: T; meta?: PaginationMeta }> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const response = await fetch(buildUrl(path, query), {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    body,
    signal: options.signal,
  });
  const payload = await parseBody(response);
  if (!response.ok) {
    throw toApiError(payload, response.status);
  }
  if (response.status === 204 || payload === null) {
    return { data: undefined as T };
  }
  const success = payload as ApiSuccess<T>;
  return { data: success.data, meta: success.meta };
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>, options?: RequestOptions) =>
    request<T>(path, { method: 'GET', ...options }, query),
  getWithMeta: <T>(
    path: string,
    query?: Record<string, QueryValue>,
    options?: RequestOptions,
  ) => requestWithMeta<T>(path, { method: 'GET', ...options }, query),
  post: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    request<T>(path, { method: 'POST', body, ...options }),
  patch: <T>(path: string, body?: unknown, options: RequestOptions = {}) =>
    request<T>(path, { method: 'PATCH', body, ...options }),
  delete: <T>(path: string, options: RequestOptions = {}) =>
    request<T>(path, { method: 'DELETE', ...options }),
  upload: <T>(path: string, formData: FormData, options: RequestOptions = {}) =>
    request<T>(path, { method: 'POST', body: formData, ...options }),
  getBlob: async (path: string, options: RequestOptions = {}): Promise<Blob> => {
    const response = await fetch(buildUrl(path), {
      method: 'GET',
      credentials: 'include',
      headers: options.headers,
      signal: options.signal,
    });
    if (!response.ok) {
      const payload = await parseBody(response).catch(() => null);
      throw toApiError(payload, response.status);
    }
    return response.blob();
  },
  assetUrl: (path: string | null | undefined): string | null =>
    path ? `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}` : null,
};
