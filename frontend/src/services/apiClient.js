const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
export const BACKEND_ORIGIN = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

export async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.error?.message || `Request failed with status ${response.status}.`;
    const error = new Error(message);
    error.code = data?.error?.code || 'API_ERROR';
    error.status = response.status;
    throw error;
  }

  return data;
}
