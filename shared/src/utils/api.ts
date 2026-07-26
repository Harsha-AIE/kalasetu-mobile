import { Platform } from 'react-native';

// Dynamic API Base URL detection across Web, Expo Go, and Emulators
const getBaseUrl = () => {
  // 1. Web Platform: Always use localhost for local web development
  if (Platform.OS === 'web') {
    return 'http://localhost:8000/api/v1';
  }

  try {
    // 2. Mobile Expo Go / Physical Devices: Extract computer's Wi-Fi IP so mobile phones can reach your PC
    const Constants = require('expo-constants').default;
    const debuggerHost = Constants?.expoConfig?.hostUri || Constants?.manifest?.debuggerHost || Constants?.manifest2?.extra?.expoGo?.debuggerHost;
    if (debuggerHost) {
      const ip = debuggerHost.split(':')[0];
      if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
        return `http://${ip}:8000/api/v1`;
      }
    }
  } catch (e) {}

  // 3. Fallback for Android Studio Emulator
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api/v1';
  }
  return 'http://localhost:8000/api/v1';
};

export const API_BASE_URL = getBaseUrl();
console.log('[KalaSetu API] Connecting to backend at:', API_BASE_URL);

let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      let errorDetail = 'An unexpected server error occurred.';
      try {
        const errJson = await response.json();
        errorDetail = errJson.detail || errJson.message || errorDetail;
      } catch (e) {}
      throw new Error(errorDetail);
    }

    if (response.status === 204) {
      return {} as T;
    }

    return response.json() as Promise<T>;
  } catch (err: any) {
    console.error(`[KalaSetu API Error] Failed request to ${url}:`, err.message);
    throw err;
  }
}

export async function uploadMediaFile(file: { uri: string; name: string; type: string } | File): Promise<string> {
  const url = `${API_BASE_URL}/storage/upload`;
  const formData = new FormData();

  if (typeof window !== 'undefined' && file instanceof File) {
    formData.append('file', file);
  } else {
    formData.append('file', file as any);
  }

  const headers: Record<string, string> = {};
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    let errorDetail = 'File upload failed.';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errorDetail;
    } catch (e) {}
    throw new Error(errorDetail);
  }

  const data = await response.json();
  return data.url;
}
