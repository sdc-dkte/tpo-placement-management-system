import { clearSession, getSessionToken } from './session';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export async function apiFetch(endpoint, { token = getSessionToken(), headers = {}, ...config } = {}) {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const response = await fetch(`${API_BASE}${path}`, {
    ...config,
    headers: {
      ...headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (response.status === 401) clearSession(token);
  return response;
}

export async function apiClient(endpoint, { body, headers = {}, ...config } = {}) {
  const response = await apiFetch(endpoint, {
    method: body ? 'POST' : 'GET',
    ...config,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: 'Invalid response from server.',
  }));

  if (!response.ok) {
    const error = new Error(data.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
