const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "uniblog_token";
const USER_STORAGE_KEY = "uniblog_user";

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

export async function apiRequest(endpoint, { method = "GET", body, auth = false } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const { token } = getStoredAuth();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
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

export function registerAccount({ fullName, username, email, password }) {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: { fullName, username, email, password },
  });
}

export function loginAccount({ identifier, email, username, password }) {
  return apiRequest("/api/auth/login", {
    method: "POST",
    body: { identifier: identifier ?? username ?? email, password },
  });
}

export function fetchCurrentUser() {
  return apiRequest("/api/auth/me", { auth: true });
}

export function changePassword({ currentPassword, newPassword }) {
  return apiRequest("/api/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
    auth: true,
  });
}

export function fetchUsers({ search = "", role = "" } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (role && role !== "all") params.set("role", role);
  const query = params.toString();
  return apiRequest(`/api/users${query ? `?${query}` : ""}`, { auth: true });
}

export function createUserByAdmin(payload) {
  return apiRequest("/api/users", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function updateUserByAdmin(userId, payload) {
  return apiRequest(`/api/users/${userId}`, {
    method: "PATCH",
    body: payload,
    auth: true,
  });
}

export function updateUserStatusByAdmin(userId, isActive) {
  return apiRequest(`/api/users/${userId}/status`, {
    method: "PATCH",
    body: { isActive },
    auth: true,
  });
}

export function deleteUserByAdmin(userId) {
  return apiRequest(`/api/users/${userId}`, {
    method: "DELETE",
    auth: true,
  });
}

export function fetchCategories() {
  return apiRequest("/api/categories");
}

export function createCategoryApi(payload) {
  return apiRequest("/api/categories", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function fetchApprovedPosts({ search = "", category = "" } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (category && category !== "all") params.set("category", category);
  const query = params.toString();
  return apiRequest(`/api/posts${query ? `?${query}` : ""}`);
}

export function fetchMyPosts(status = "") {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  const query = params.toString();
  return apiRequest(`/api/posts/mine${query ? `?${query}` : ""}`, { auth: true });
}

export function fetchPendingPosts(status = "pending") {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  const query = params.toString();
  return apiRequest(`/api/posts/pending${query ? `?${query}` : ""}`, { auth: true });
}

export function createPostApi(payload) {
  return apiRequest("/api/posts", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function updatePostApi(postId, payload) {
  return apiRequest(`/api/posts/${postId}`, {
    method: "PATCH",
    body: payload,
    auth: true,
  });
}

export function submitPostApi(postId) {
  return apiRequest(`/api/posts/${postId}/submit`, {
    method: "PATCH",
    auth: true,
  });
}

export function moderatePostApi(postId, payload) {
  return apiRequest(`/api/posts/${postId}/moderate`, {
    method: "PATCH",
    body: payload,
    auth: true,
  });
}

export function deletePostApi(postId) {
  return apiRequest(`/api/posts/${postId}`, {
    method: "DELETE",
    auth: true,
  });
}
