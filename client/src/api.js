const BASE_URL = import.meta.env.VITE_API_URL || ''; // empty = same origin (dev proxy / nginx)
const TOKEN_KEY = 'sweety_token';

export class ApiError extends Error {
  constructor(message, status, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Please check your connection and try again.', 0);
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized(); // session expired -> back to login
    throw new ApiError(data.error || 'Something went wrong. Please try again.', response.status, data.field);
  }
  return data;
}

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body }),
  login: (body) => request('/api/auth/login', { method: 'POST', body }),
  me: () => request('/api/auth/me'),
  listReadings: (params) => request(`/api/readings?${new URLSearchParams(params)}`),
  createReading: (body) => request('/api/readings', { method: 'POST', body }),
  updateReading: (id, body) => request(`/api/readings/${id}`, { method: 'PUT', body }),
  deleteReading: (id) => request(`/api/readings/${id}`, { method: 'DELETE' }),
  getReports: (date) => request(`/api/reports?date=${date}`),
};
