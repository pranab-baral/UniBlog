const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "uniblog_token";
const USER_STORAGE_KEY = "uniblog_user";

async function postAuthJson(endpoint, payload) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    const networkError = new Error(
      "Unable to connect to the server. Please check that the backend is running."
    );
    networkError.status = 0;
    throw networkError;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const apiError = new Error(data?.message || "Request failed. Please try again.");
    apiError.status = response.status;
    apiError.errors = data?.errors || null;
    throw apiError;
  }

  return data;
}

export function registerAccount({ fullName, email, password }) {
  return postAuthJson("/api/auth/register", { fullName, email, password });
}

export function loginAccount({ email, password }) {
  return postAuthJson("/api/auth/login", { email, password });
}

export function saveAuthSession({ token, user }) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  }
}

export function getStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    const user = rawUser ? JSON.parse(rawUser) : null;
    return { token, user };
  } catch {
    return { token: null, user: null };
  }
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}
