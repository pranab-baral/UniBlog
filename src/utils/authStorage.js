import { clearAuthSession, getStoredAuth } from "./auth.js";

export const ROLE_REGISTRY_KEY = "uniblog_role_registry";
export const USERS_KEY = "uniblog_users";
export const CURRENT_USER_KEY = "uniblog_current_user";
export const USER_PROFILES_KEY = "uniblog_user_profiles";

export const ROLES = ["visitor", "contributor", "subadmin", "admin"];

export const ROLE_LABELS = {
  visitor: "Public visitor",
  contributor: "Contributor",
  subadmin: "Sub-admin",
  admin: "Administrator",
};

export const DEFAULT_ADMIN = {
  email: "admin@uniblog.edu",
  fullName: "System Admin",
  password: "admin1234",
  role: "admin",
};

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function loadRoleRegistry() {
  const stored = readJson(ROLE_REGISTRY_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }

  const seeded = [
    {
      email: DEFAULT_ADMIN.email,
      fullName: DEFAULT_ADMIN.fullName,
      role: DEFAULT_ADMIN.role,
      addedAt: new Date().toISOString(),
    },
  ];
  writeJson(ROLE_REGISTRY_KEY, seeded);
  return seeded;
}

export function loadUsers() {
  const stored = readJson(USERS_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }

  const seeded = [{ ...DEFAULT_ADMIN }];
  writeJson(USERS_KEY, seeded);
  return seeded;
}

export function findRegisteredEntry(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  return loadRoleRegistry().find((entry) => normalizeEmail(entry.email) === normalized) || null;
}

export function getCurrentUser() {
  const { user: backendUser } = getStoredAuth();
  if (backendUser && backendUser.email) {
    const profiles = readJson(USER_PROFILES_KEY, {});
    const profile =
      profiles && typeof profiles === "object"
        ? profiles[normalizeEmail(backendUser.email)] || {}
        : {};
    return {
      ...profile,
      ...backendUser,
      role: backendUser.role || "contributor",
      fullName: backendUser.fullName || "",
    };
  }

  const current = readJson(CURRENT_USER_KEY, null);
  if (!current || !current.email) return null;

  const entry = findRegisteredEntry(current.email);
  if (!entry) return null;
  const profiles = readJson(USER_PROFILES_KEY, {});
  const profile =
    profiles && typeof profiles === "object"
      ? profiles[normalizeEmail(current.email)] || {}
      : {};

  return {
    ...current,
    ...profile,
    role: entry.role,
    fullName: current.fullName || entry.fullName || "",
  };
}

export function getUserProfile(email) {
  const profiles = readJson(USER_PROFILES_KEY, {});
  if (!profiles || typeof profiles !== "object") return {};
  return profiles[normalizeEmail(email)] || {};
}

export function updateUserProfileByAdmin(email, personalInfo) {
  if (getCurrentUser()?.role !== "admin") {
    return { ok: false, error: "Only administrators can update user personal information." };
  }

  const normalized = normalizeEmail(email);
  if (!normalized || !findRegisteredEntry(normalized)) {
    return { ok: false, error: "User not found." };
  }

  const profiles = readJson(USER_PROFILES_KEY, {});
  try {
    localStorage.setItem(
      USER_PROFILES_KEY,
      JSON.stringify({
        ...profiles,
        [normalized]: {
          gender: String(personalInfo.gender || ""),
          batch: String(personalInfo.batch || "").trim(),
          enrolledProgram: String(personalInfo.enrolledProgram || "").trim(),
          contactNumber: String(personalInfo.contactNumber || "").trim(),
        },
      })
    );
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not update user information. Please try again." };
  }
}

export function saveCurrentUser(user) {
  if (!user) {
    try {
      localStorage.removeItem(CURRENT_USER_KEY);
    } catch {
      // Ignore storage errors.
    }
    return;
  }
  writeJson(CURRENT_USER_KEY, user);
}

export function logoutUser() {
  clearAuthSession();
  saveCurrentUser(null);
}

export function registerEmailByAdmin({
  email,
  role,
  fullName = "",
  password = "",
  personalInfo = {},
}) {
  if (getCurrentUser()?.role !== "admin") {
    return { ok: false, error: "Only administrators can add users." };
  }

  const normalized = normalizeEmail(email);
  const trimmedName = String(fullName || "").trim();
  const initialPassword = String(password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (!ROLES.includes(role)) {
    return { ok: false, error: "Select a valid role." };
  }
  if (!trimmedName) {
    return { ok: false, error: "Enter the user's full name." };
  }
  if (initialPassword.length < 8) {
    return { ok: false, error: "Initial password must be at least 8 characters." };
  }

  const registry = loadRoleRegistry();
  const users = loadUsers();
  const existingIndex = registry.findIndex((entry) => normalizeEmail(entry.email) === normalized);

  if (existingIndex >= 0) {
    return { ok: false, error: "This email is already registered in the system." };
  }

  const nextRegistry = [
    {
      email: normalized,
      fullName: trimmedName,
      role,
      addedAt: new Date().toISOString(),
    },
    ...registry,
  ];
  writeJson(ROLE_REGISTRY_KEY, nextRegistry);

  const nextUsers = [
    ...users.filter((user) => normalizeEmail(user.email) !== normalized),
    {
      email: normalized,
      fullName: trimmedName,
      password: initialPassword,
      role,
    },
  ];
  writeJson(USERS_KEY, nextUsers);

  const profiles = readJson(USER_PROFILES_KEY, {});
  writeJson(USER_PROFILES_KEY, {
    ...profiles,
    [normalized]: {
      gender: String(personalInfo.gender || ""),
      batch: String(personalInfo.batch || "").trim(),
      enrolledProgram: String(personalInfo.enrolledProgram || "").trim(),
      contactNumber: String(personalInfo.contactNumber || "").trim(),
    },
  });

  return { ok: true, registry: nextRegistry };
}

export function updateUserRoleByAdmin(email, newRole) {
  const normalized = normalizeEmail(email);
  if (!ROLES.includes(newRole)) {
    return { ok: false, error: "Invalid role." };
  }

  const registry = loadRoleRegistry();
  const target = registry.find((entry) => normalizeEmail(entry.email) === normalized);
  if (!target) {
    return { ok: false, error: "User not found." };
  }

  if (target.role === "admin" && newRole !== "admin") {
    const adminCount = registry.filter((entry) => entry.role === "admin").length;
    if (adminCount <= 1) {
      return { ok: false, error: "At least one admin account must remain in the system." };
    }
  }

  const nextRegistry = registry.map((entry) =>
    normalizeEmail(entry.email) === normalized ? { ...entry, role: newRole } : entry
  );
  writeJson(ROLE_REGISTRY_KEY, nextRegistry);

  const users = loadUsers().map((user) =>
    normalizeEmail(user.email) === normalized ? { ...user, role: newRole } : user
  );
  writeJson(USERS_KEY, users);

  const current = readJson(CURRENT_USER_KEY, null);
  if (current && normalizeEmail(current.email) === normalized) {
    writeJson(CURRENT_USER_KEY, { ...current, role: newRole });
  }

  return { ok: true, registry: nextRegistry };
}

export function removeEmailByAdmin(email) {
  const normalized = normalizeEmail(email);
  const registry = loadRoleRegistry();
  const target = registry.find((entry) => normalizeEmail(entry.email) === normalized);

  if (!target) {
    return { ok: false, error: "User not found." };
  }

  if (target.role === "admin") {
    const adminCount = registry.filter((entry) => entry.role === "admin").length;
    if (adminCount <= 1) {
      return { ok: false, error: "Cannot remove the last remaining admin." };
    }
  }

  const nextRegistry = registry.filter((entry) => normalizeEmail(entry.email) !== normalized);
  writeJson(ROLE_REGISTRY_KEY, nextRegistry);

  const nextUsers = loadUsers().filter((user) => normalizeEmail(user.email) !== normalized);
  writeJson(USERS_KEY, nextUsers);

  const current = readJson(CURRENT_USER_KEY, null);
  if (current && normalizeEmail(current.email) === normalized) {
    logoutUser();
  }

  return { ok: true, registry: nextRegistry };
}

export function loginWithCredentials({ email, password }) {
  const normalized = normalizeEmail(email);
  const entry = findRegisteredEntry(normalized);
  if (!entry) {
    return {
      ok: false,
      code: "unregistered",
      error: "This email is not registered by an admin.",
    };
  }

  const account = loadUsers().find((user) => normalizeEmail(user.email) === normalized);
  if (!account) {
    return {
      ok: false,
      code: "pending_signup",
      error: "Your account does not have a password yet. Ask an admin to set it.",
    };
  }

  if (account.password !== password) {
    return {
      ok: false,
      code: "invalid",
      error: "The email or password is incorrect.",
    };
  }

  const signedInUser = {
    fullName: account.fullName || entry.fullName || ROLE_LABELS[entry.role],
    email: normalized,
    role: entry.role,
  };
  saveCurrentUser(signedInUser);

  return { ok: true, user: signedInUser };
}
