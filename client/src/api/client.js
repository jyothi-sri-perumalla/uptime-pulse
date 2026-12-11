// All communication with the Express API goes through this file.
const BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details; // field-level validation messages from the server
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

async function request(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check that the API is running.', 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized(); // expired or invalid token: log out
    throw new ApiError(data?.error?.message || 'Something went wrong', res.status, data?.error?.details);
  }
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  listMonitors: () => request('/monitors'),
  createMonitor: (body) => request('/monitors', { method: 'POST', body }),
  getMonitor: (id) => request(`/monitors/${id}`),
  updateMonitor: (id, body) => request(`/monitors/${id}`, { method: 'PATCH', body }),
  deleteMonitor: (id) => request(`/monitors/${id}`, { method: 'DELETE' }),
  getChecks: (id, limit = 50) => request(`/monitors/${id}/checks?limit=${limit}`),
  getStats: (id, hours = 24) => request(`/monitors/${id}/stats?hours=${hours}`),
  checkNow: (id) => request(`/monitors/${id}/check`, { method: 'POST' }),
};
