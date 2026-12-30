import { getCurrentUser } from "../utils/authStorage.js";
import type { InteractionEvent, InteractionType } from "./types.ts";

export const ACTIVITY_LOG_KEY = "uniblog_activity_log";
const MAX_EVENTS = 5000;
const INTERACTION_TYPES: InteractionType[] = ["view", "comment", "like", "download"];

function isInteractionEvent(value: unknown): value is InteractionEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Partial<InteractionEvent>;
  return (
    INTERACTION_TYPES.includes(event.type as InteractionType) &&
    typeof event.targetId === "string" &&
    typeof event.timestamp === "number"
  );
}

export function loadActivityLog(): InteractionEvent[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_LOG_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isInteractionEvent) : [];
  } catch {
    return [];
  }
}

export function trackActivity(type: InteractionType, targetId: string): void {
  const user = getCurrentUser();
  const event: InteractionEvent = {
    type,
    targetId,
    userEmail: user?.email || "",
    timestamp: Date.now(),
  };
  try {
    const next = [...loadActivityLog(), event].slice(-MAX_EVENTS);
    localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}
