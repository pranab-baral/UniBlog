import { getCurrentUser, loadRoleRegistry, normalizeEmail } from "../utils/authStorage.js";
import { getNoteStatus, loadNotes } from "../utils/notesStorage.js";
import { getPostStatus, loadPosts } from "../utils/postStorage.js";
import { loadActivityLog } from "./activityLog.ts";
import type {
  AnalyticsDataset,
  AnalyticsNote,
  AnalyticsPost,
  AnalyticsUser,
  ContentStatus,
  UserRole,
} from "./types.ts";

const LEGACY_SAMPLE_KEYS = ["uniblog_analytics_sample_data", "uniblog_analytics_include_sample"];

type StoredRecord = Record<string, unknown>;

function toTimestamp(value: unknown): number {
  const time = typeof value === "number" ? value : Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : 0;
}

function toText(value: unknown, fallback = ""): string {
  const text = typeof value === "string" ? value.trim() : "";
  return text || fallback;
}

function toStatus(value: string): ContentStatus {
  return value === "pending" || value === "rejected" ? value : "approved";
}

function loadAppData(): AnalyticsDataset {
  const events = loadActivityLog();
  const lastActivity = new Map<string, number>();
  events.forEach((event) => {
    const email = normalizeEmail(event.userEmail);
    if (email) lastActivity.set(email, Math.max(lastActivity.get(email) || 0, event.timestamp));
  });
  const currentEmail = normalizeEmail(getCurrentUser()?.email);

  const users: AnalyticsUser[] = (loadRoleRegistry() as StoredRecord[]).map((entry) => {
    const email = normalizeEmail(entry.email);
    return {
      email,
      name: toText(entry.fullName, email),
      role: toText(entry.role, "contributor") as UserRole,
      registeredAt: toTimestamp(entry.addedAt),
      lastActiveAt: email === currentEmail ? Date.now() : lastActivity.get(email) ?? null,
    };
  });

  const posts: AnalyticsPost[] = (loadPosts() as StoredRecord[]).map((post) => ({
    id: String(post.id),
    title: toText(post.title, "Untitled post"),
    author: toText(post.author, "Unknown"),
    authorEmail: normalizeEmail(post.authorEmail),
    category: toText(post.tag, "Others"),
    status: toStatus(getPostStatus(post)),
    createdAt: toTimestamp(post.createdAt ?? post.date),
  }));

  const notes: AnalyticsNote[] = (loadNotes() as StoredRecord[]).map((note) => ({
    id: String(note.id),
    name: toText(note.name, "Untitled note"),
    course: toText(note.courseName, "General"),
    semester: toText(note.semester, "—"),
    fileType: toText(note.type, "Other").toUpperCase(),
    uploader: toText(note.uploaderName, "Unknown"),
    uploaderEmail: normalizeEmail(note.uploaderEmail),
    status: toStatus(getNoteStatus(note)),
    uploadedAt: toTimestamp(note.uploadedAt),
  }));

  return { users, posts, notes, events };
}

function clearLegacySampleData(): void {
  try {
    LEGACY_SAMPLE_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage errors.
  }
}

export function loadAnalyticsDataset(): AnalyticsDataset {
  clearLegacySampleData();
  return loadAppData();
}
