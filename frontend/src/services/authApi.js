import { BACKEND_ORIGIN, requestJson } from './apiClient';

export function getGoogleLoginUrl(role = '') {
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  const query = params.toString();
  return `${BACKEND_ORIGIN}/api/auth/google${query ? `?${query}` : ''}`;
}

export function fetchAuthStatus() {
  return requestJson('/api/auth/status');
}

export function fetchCurrentUser() {
  return requestJson('/api/auth/me');
}

export function fetchHospitalsDirectory() {
  return requestJson('/api/auth/hospitals');
}

export function submitRoleOnboarding(payload) {
  return requestJson('/api/auth/onboarding', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function signOutSession() {
  return requestJson('/api/auth/logout', {
    method: 'POST',
  });
}
