import { Platform } from 'react-native';

/* =====================================================================
 * Base URL
 * 1. EXPO_PUBLIC_API_URL (set in eas.json for APK builds, or .env locally)
 * 2. Dev fallback: web -> localhost, Expo Go -> the dev PC's LAN IP,
 *    Android emulator -> 10.0.2.2
 * ===================================================================== */

const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL;

const getDevBaseUrl = () => {
  if (Platform.OS === 'web') {
    return 'http://localhost:8000/api/v1';
  }
  try {
    // Expo Go / dev client on a phone: use the dev PC's Wi-Fi IP so the phone can reach it.
    const Constants = require('expo-constants').default;
    const debuggerHost =
      Constants?.expoConfig?.hostUri ||
      Constants?.manifest?.debuggerHost ||
      Constants?.manifest2?.extra?.expoGo?.debuggerHost;
    if (debuggerHost) {
      const ip = debuggerHost.split(':')[0];
      if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
        return `http://${ip}:8000/api/v1`;
      }
    }
  } catch (e) {}

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api/v1';
  }
  return 'http://localhost:8000/api/v1';
};

const normalizeBase = (url: string) => {
  const trimmed = url.replace(/\/+$/, '');
  return /\/api\/v1$/.test(trimmed) ? trimmed : `${trimmed}/api/v1`;
};

export const API_BASE_URL = ENV_API_URL ? normalizeBase(ENV_API_URL) : getDevBaseUrl();

/* =====================================================================
 * Mock switch: EXPO_PUBLIC_USE_MOCKS=1 serves DATA.md fixtures from
 * shared/src/mocks instead of calling the backend.
 * ===================================================================== */

let useMocks = ['1', 'true', 'yes'].includes(String(process.env.EXPO_PUBLIC_USE_MOCKS ?? '').toLowerCase());

export const isMockMode = () => useMocks;
/** Runtime override (e.g. a hidden dev toggle). */
export const setMockMode = (on: boolean) => {
  useMocks = on;
};

type MockHandler = (method: string, path: string, body: unknown) => Promise<unknown>;
let mockHandler: MockHandler | null = null;
/** Registered by shared/src/mocks so the fixtures are only bundled where imported. */
export const registerMockHandler = (handler: MockHandler) => {
  mockHandler = handler;
};

if (__DEV__) {
  console.log('[KalaSetu API]', useMocks ? 'Mock mode (DATA.md fixtures)' : `Backend at ${API_BASE_URL}`);
}

/* =====================================================================
 * Auth tokens + refresh
 * ===================================================================== */

let authToken: string | null = null;
let refreshToken: string | null = null;
let apiRole: 'consumer' | 'artist' = 'consumer';
let onTokensChanged: ((tokens: { accessToken: string; refreshToken: string | null }) => void) | null = null;
let onAuthExpired: (() => void) | null = null;

export interface ApiConfig {
  role: 'consumer' | 'artist';
  /** Persist rotated tokens (auth store). */
  onTokens?: (tokens: { accessToken: string; refreshToken: string | null }) => void;
  /** Refresh failed: log the user out. */
  onAuthExpired?: () => void;
}

export const configureApi = (config: ApiConfig) => {
  apiRole = config.role;
  onTokensChanged = config.onTokens ?? null;
  onAuthExpired = config.onAuthExpired ?? null;
};

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const setRefreshToken = (token: string | null) => {
  refreshToken = token;
};

export const setAuthTokens = (access: string | null, refresh: string | null) => {
  authToken = access;
  refreshToken = refresh;
};

export const getAuthToken = () => authToken;

/* =====================================================================
 * Errors: backend format {"error": {"code", "message"}}
 * ===================================================================== */

export class ApiError extends Error {
  status: number;
  code: string;
  details?: { field: string; message: string }[] | null;

  constructor(status: number, code: string, message: string, details?: { field: string; message: string }[] | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const parseError = async (response: Response): Promise<ApiError> => {
  let code = `http_${response.status}`;
  let message = 'Something went wrong. Please try again.';
  let details: ApiError['details'] = null;
  try {
    const json = await response.json();
    if (json?.error) {
      code = json.error.code ?? code;
      message = json.error.message ?? message;
      details = json.error.details ?? null;
    } else if (typeof json?.detail === 'string') {
      message = json.detail;
    } else if (json?.message) {
      message = json.message;
    }
  } catch (e) {}
  return new ApiError(response.status, code, message, details);
};

let refreshing: Promise<boolean> | null = null;

const tryRefresh = async (): Promise<boolean> => {
  if (!refreshToken) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/${apiRole}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) return false;
        const data = await res.json();
        authToken = data.accessToken;
        refreshToken = data.refreshToken ?? refreshToken;
        onTokensChanged?.({ accessToken: data.accessToken, refreshToken });
        return true;
      } catch (e) {
        return false;
      } finally {
        setTimeout(() => {
          refreshing = null;
        }, 0);
      }
    })();
  }
  return refreshing;
};

/* =====================================================================
 * Requests
 * ===================================================================== */

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}, retried = false): Promise<T> {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const method = (options.method ?? 'GET').toUpperCase();

  if (useMocks) {
    if (!mockHandler) {
      throw new ApiError(0, 'mocks_not_loaded', 'Mock mode is on but shared/src/mocks was not imported.');
    }
    let body: unknown = undefined;
    if (typeof options.body === 'string') {
      try {
        body = JSON.parse(options.body);
      } catch (e) {
        body = options.body;
      }
    }
    return (await mockHandler(method, path, body)) as T;
  }

  const url = `${API_BASE_URL}${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch (err: any) {
    console.warn(`[KalaSetu API] Network error for ${method} ${url}:`, err?.message);
    throw new ApiError(0, 'network', 'Could not reach KalaSetu. Check your internet connection.');
  }

  if (!response.ok) {
    const error = await parseError(response);
    // 401 token_expired: refresh once (tokens rotate) and retry.
    // 401 session_revoked / failed refresh: sign the user out.
    if (response.status === 401 && !path.includes('/auth/')) {
      if (!retried && error.code !== 'session_revoked' && (await tryRefresh())) {
        return apiRequest<T>(endpoint, options, true);
      }
      onAuthExpired?.();
    }
    throw error;
  }
  if (response.status === 204) {
    return {} as T;
  }
  return response.json() as Promise<T>;
}

/** Query-string helper: skips undefined / null / '' values. */
export const qs = (params?: object): string => {
  if (!params) return '';
  const parts = Object.entries(params as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
};

export const api = {
  get: <T>(path: string, params?: object) => apiRequest<T>(`${path}${qs(params)}`),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
};

/* =====================================================================
 * Uploads (multipart). Returns the stored file URL.
 * ===================================================================== */

export type UploadFile = { uri: string; name: string; type: string } | File;

export interface UploadedFile {
  url: string;
  key: string;
  filename: string;
  contentType: string;
  size: number;
  width?: number | null;
  height?: number | null;
}

/**
 * On web the picker hands us `{ uri, name, type }`, not a real Blob. Appending
 * that object to FormData stringifies it ("[object Object]"), so the API gets a
 * text part for `file` and rejects it with "Expected UploadFile, received:
 * <class 'str'>". Read the bytes back and send a real Blob/File part instead.
 */
const isBlob = (value: unknown): value is Blob => typeof Blob !== 'undefined' && value instanceof Blob;

const toUploadPart = async (file: UploadFile): Promise<Blob> => {
  if (isBlob(file)) return file;
  const { uri, name, type } = file;
  const blob = await (await fetch(uri)).blob();
  if (typeof File !== 'undefined') {
    return new File([blob], name || 'upload', { type: type || blob.type });
  }
  return blob;
};

/** POST /storage/upload (multipart: `file`, optional `kind`). Returns the stored file record. */
export async function uploadFile(file: UploadFile, kind?: string): Promise<UploadedFile> {
  if (useMocks) {
    // Mock mode: keep the local file URI so previews still render.
    const url = 'uri' in file ? file.uri : URL.createObjectURL(file);
    const name = 'name' in file ? file.name : 'upload';
    const type = 'type' in file ? file.type : 'image/jpeg';
    return { url, key: `mock/${name}`, filename: name, contentType: type, size: 0 };
  }

  const formData = new FormData();
  if (Platform.OS === 'web') {
    formData.append('file', await toUploadPart(file), 'name' in file ? file.name : 'upload');
  } else {
    // React Native's FormData understands the { uri, name, type } shape natively.
    formData.append('file', file as any);
  }
  if (kind) formData.append('kind', kind);

  const send = () =>
    fetch(`${API_BASE_URL}/storage/upload`, {
      method: 'POST',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      body: formData,
    });

  let response = await send();
  if (response.status === 401 && (await tryRefresh())) {
    response = await send();
  }
  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

/** Legacy helper: uploads and returns only the URL. */
export async function uploadMediaFile(file: UploadFile, kind?: string): Promise<string> {
  const res = await uploadFile(file, kind);
  return res.url;
}
