export const NOTES_STORAGE_KEY = "uniblog_notes";
export const NOTES_CHANGED_EVENT = "uniblog:notes-changed";

export const NOTE_STATUSES = ["pending", "approved", "rejected"];

export const NOTE_STATUS_LABELS = {
  pending: "Pending Review",
  approved: "Approved",
  rejected: "Rejected",
};

export const SEMESTER_OPTIONS = [
  { value: "1st Semester", label: "1st Sem" },
  { value: "2nd Semester", label: "2nd Sem" },
  { value: "3rd Semester", label: "3rd Sem" },
  { value: "4th Semester", label: "4th Sem" },
  { value: "5th Semester", label: "5th Sem" },
  { value: "6th Semester", label: "6th Sem" },
  { value: "7th Semester", label: "7th Sem" },
  { value: "8th Semester", label: "8th Sem" },
];

function extractSemesterNumber(rawSemester) {
  const value = String(rawSemester || "").trim().toLowerCase();
  if (!value) return null;

  const digitMatch = value.match(/(?:^|\s|sem(?:ester)?\s*)([1-8])(?:st|nd|rd|th)?(?:\s*sem(?:ester)?|\s|$)/);
  if (digitMatch) return Number(digitMatch[1]);

  const wordMap = {
    first: 1,
    second: 2,
    third: 3,
    fourth: 4,
    fifth: 5,
    sixth: 6,
    seventh: 7,
    eighth: 8,
  };
  for (const [word, num] of Object.entries(wordMap)) {
    if (value.includes(word)) return num;
  }
  return null;
}

export function matchesSemesterFilter(noteSemester, selectedSemester) {
  if (!selectedSemester || selectedSemester === "all") return true;
  const targetNum = extractSemesterNumber(selectedSemester);
  const noteNum = extractSemesterNumber(noteSemester);
  if (targetNum !== null && noteNum !== null) {
    return targetNum === noteNum;
  }
  return (
    String(noteSemester || "").trim().toLowerCase() ===
    String(selectedSemester).trim().toLowerCase()
  );
}

function loadJsonArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadNotes() {
  const notes = loadJsonArray(NOTES_STORAGE_KEY);
  return notes.map((note) => ({
    ...note,
    status: note.status || "approved",
  }));
}

export function saveNotes(notes) {
  try {
    const serializableNotes = notes.map(({ url: _url, ...rest }) => rest);
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(serializableNotes));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

export function dispatchNotesChanged() {
  window.dispatchEvent(new Event(NOTES_CHANGED_EVENT));
}

export function getNoteStatus(note) {
  return note.status || "approved";
}

export function isNoteVisibleTo(note, user) {
  const status = getNoteStatus(note);
  if (status === "approved") return true;
  if (status === "rejected") return user?.role === "admin";
  if (user?.role === "admin" || user?.role === "subadmin") return true;
  return !!user?.email && note.uploaderEmail === user.email;
}

export function setNoteStatus(notes, noteId, status) {
  if (!NOTE_STATUSES.includes(status)) return notes;
  return notes.map((note) => (note.id === noteId ? { ...note, status } : note));
}

export function removeNote(notes, noteId) {
  return notes.filter((note) => note.id !== noteId);
}
