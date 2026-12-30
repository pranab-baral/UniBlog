import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import SemesterDropdown from "../components/SemesterDropdown.jsx";
import { trackActivity } from "../analytics/activityLog.ts";
import { getCurrentUser } from "../utils/authStorage.js";
import {
  NOTES_CHANGED_EVENT,
  NOTE_STATUS_LABELS,
  SEMESTER_OPTIONS,
  getNoteStatus,
  isNoteVisibleTo,
  loadNotes,
  matchesSemesterFilter,
  saveNotes,
} from "../utils/notesStorage.js";
import {
  formatFileSize,
  getFileExtension,
  stripExtension,
  triggerUrlDownload,
} from "../utils/fileHelpers.js";

const ALLOWED_TYPES = new Set(["PDF", "DOCX", "PPTX", "ZIP"]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_PERSIST_BYTES = 3 * 1024 * 1024;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function FileIcon() {
  return (
    <svg className="note-file-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6" />
      <path d="M9 17h4" />
    </svg>
  );
}

function CloudUploadIcon() {
  return (
    <svg className="upload-cloud-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 18a4.5 4.5 0 0 1-.4-8.98A5.5 5.5 0 0 1 17.3 7.4 4.2 4.2 0 0 1 18 15.7" />
      <path d="M12 19v-7" />
      <path d="m9.5 14.5 2.5-2.5 2.5 2.5" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 16V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V17" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg className="post-trash-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

export default function Notes() {
  const currentUser = getCurrentUser();
  const isVisitor = (currentUser?.role || "visitor") === "visitor";
  const [notes, setNotes] = useState(loadNotes);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSemester, setSelectedSemester] = useState("all");
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [semester, setSemester] = useState("");
  const [courseName, setCourseName] = useState("");
  const [pendingFiles, setPendingFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [feedback, setFeedback] = useState("");
  const fileInputRef = useRef(null);
  const semesterInputRef = useRef(null);
  const courseInputRef = useRef(null);
  const objectUrlsRef = useRef([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  useEffect(() => {
    function handleNotesChanged() {
      setNotes(loadNotes());
    }
    window.addEventListener(NOTES_CHANGED_EVENT, handleNotesChanged);
    return () => window.removeEventListener(NOTES_CHANGED_EVENT, handleNotesChanged);
  }, []);

  useEffect(() => {
    if (!uploadModalOpen) return;
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setUploadModalOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [uploadModalOpen]);

  function openUploadModal() {
    setUploadError("");
    setUploadModalOpen(true);
  }

  function closeUploadModal() {
    setUploadModalOpen(false);
    setUploadError("");
    setIsDragging(false);
  }

  async function commitFiles(files, semesterLabel, courseLabel) {
    const uploader = getCurrentUser();
    const uploadedNotes = await Promise.all(
      files.map(async (file) => {
        let dataUrl;
        if (file.size <= MAX_PERSIST_BYTES) {
          try {
            dataUrl = await readFileAsDataUrl(file);
          } catch {
            dataUrl = undefined;
          }
        }
        const url = URL.createObjectURL(file);
        objectUrlsRef.current.push(url);
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: stripExtension(file.name),
          courseName: courseLabel,
          semester: semesterLabel,
          type: getFileExtension(file.name),
          size: formatFileSize(file.size),
          fileName: file.name,
          url,
          dataUrl,
          uploaderEmail: uploader?.email || "",
          uploaderName: uploader?.fullName || uploader?.email || "",
          uploadedAt: new Date().toISOString(),
          status: uploader?.role === "admin" || uploader?.role === "subadmin" ? "approved" : "pending",
        };
      })
    );

    setNotes((prev) => [...uploadedNotes, ...prev]);
    const count = uploadedNotes.length;
    const isAdmin = uploader?.role === "admin" || uploader?.role === "subadmin";
    setFeedback(
      `Uploaded ${count} note${count === 1 ? "" : "s"} for ${courseLabel} (${semesterLabel})${
        isAdmin ? "." : " — submitted for review."
      }`
    );
    setPendingFiles([]);
    setSemester("");
    setCourseName("");
    setUploadError("");
    setUploadModalOpen(false);
  }

  function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const validFiles = [];
    const errors = [];

    files.forEach((file) => {
      const ext = getFileExtension(file.name);
      if (!ALLOWED_TYPES.has(ext)) {
        errors.push(`"${file.name}" is not a supported format (PDF, DOCX, PPTX, ZIP).`);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push(`"${file.name}" exceeds the 10MB limit.`);
        return;
      }
      validFiles.push(file);
    });

    if (validFiles.length > 0) {
      setPendingFiles((prev) => [...prev, ...validFiles]);
    }
    setUploadError(errors[0] || "");
  }

  function handleUploadSubmit(event) {
    event.preventDefault();
    const trimmedCourse = courseName.trim();
    const trimmedSemester = semester.trim();

    if (!trimmedCourse) {
      setUploadError("Please enter the course name before uploading.");
      courseInputRef.current?.focus();
      return;
    }
    if (!trimmedSemester) {
      setUploadError("Please select which semester these notes are for before uploading.");
      semesterInputRef.current?.focus();
      return;
    }
    if (pendingFiles.length === 0) {
      setUploadError("Please choose at least one file to upload.");
      return;
    }

    commitFiles(pendingFiles, trimmedSemester, trimmedCourse);
  }

  function handleRemovePending(indexToRemove) {
    setPendingFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
    setUploadError("");
  }

  function handleFileChange(event) {
    addFiles(event.target.files);
    event.target.value = "";
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function canDeleteNote(note) {
    const uploader = getCurrentUser();
    if (!uploader) return false;
    if (uploader.role === "admin" || uploader.role === "subadmin") return true;
    return note.uploaderEmail === uploader.email;
  }

  function handleDeleteNote(note) {
    if (!confirm(`Are you sure you want to delete "${note.name}"?`)) return;
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    setFeedback("Note deleted.");
  }

  function handleDownload(note) {
    trackActivity("download", note.id);

    if (note.url) {
      triggerUrlDownload(
        note.url,
        note.fileName || `${note.name}.${note.type.toLowerCase()}`
      );
      return;
    }

    if (note.dataUrl) {
      triggerUrlDownload(
        note.dataUrl,
        note.fileName || `${note.name}.${note.type.toLowerCase()}`
      );
      return;
    }

    const blob = new Blob(
      [`${note.name}\nFormat: ${note.type}\nSize: ${note.size}\n`],
      { type: "text/plain;charset=utf-8" }
    );
    const tempUrl = URL.createObjectURL(blob);
    triggerUrlDownload(tempUrl, `${note.name}.txt`);
    URL.revokeObjectURL(tempUrl);
  }

  const visibleNotes = notes.filter((note) => isNoteVisibleTo(note, currentUser));
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredNotes = visibleNotes.filter((note) => {
    if (!matchesSemesterFilter(note.semester, selectedSemester)) return false;
    if (!normalizedQuery) return true;
    return (
      note.name.toLowerCase().includes(normalizedQuery) ||
      String(note.courseName || "").toLowerCase().includes(normalizedQuery) ||
      String(note.semester || "").toLowerCase().includes(normalizedQuery) ||
      String(note.type || "").toLowerCase().includes(normalizedQuery) ||
      String(note.uploaderName || "").toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <main className="home-page">
      <SiteHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search notes by name, course, semester, or uploader..."
      />
      <section className="home-content notes-page">
        {isVisitor ? (
          <div className="posts-empty-state">
            <h2>Sign in Required for Notes</h2>
            <p>
              Visitors can only view blog posts on Home. Sign in with a Contributor, Sub-admin, or Administrator
              email to access study notes.
            </p>
            <div className="admin-denied-actions">
              {!currentUser && (
                <Link className="new-post-btn admin-link-btn" to="/login">
                  Sign in
                </Link>
              )}
              <Link className="post-cancel-btn admin-link-btn" to="/home">
                Back to Blog Posts
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="admin-header-row">
              <div className="notes-header admin-header-copy">
                <h1>Notes</h1>
                <p>Browse and download study materials shared by your university community.</p>
              </div>
              <button
                type="button"
                className="admin-action-btn primary"
                onClick={openUploadModal}
              >
                <UploadIcon />
                Upload Notes
              </button>
            </div>

            {feedback && (
              <div className="admin-feedback-banner success" role="status">
                <span>{feedback}</span>
                <button
                  type="button"
                  className="admin-feedback-close"
                  aria-label="Dismiss message"
                  onClick={() => setFeedback("")}
                >
                  ×
                </button>
              </div>
            )}

            <div className="notes-filter-row">
              <span className="results-count">
                Showing {filteredNotes.length} of {visibleNotes.length} note
                {visibleNotes.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="notes-table-card notes-table-card-filterable">
              <table className="notes-table">
                <thead>
                  <tr>
                    <th scope="col">File Name</th>
                    <th scope="col">Course</th>
                    <th scope="col" className="notes-th-filter">
                      <SemesterDropdown
                        value={selectedSemester}
                        onChange={setSelectedSemester}
                        compact
                      />
                    </th>
                    <th scope="col">Type</th>
                    <th scope="col">Size</th>
                    <th scope="col">Uploaded By</th>
                    <th scope="col">Status</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNotes.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="notes-table-empty">
                        <p className="empty-inline-message">
                          {normalizedQuery
                            ? `No notes match "${searchQuery.trim()}".`
                            : selectedSemester === "all"
                              ? "No notes uploaded yet."
                              : `No notes uploaded for ${selectedSemester} yet.`}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredNotes.map((note) => (
                      <tr key={note.id}>
                        <td>
                          <div className="note-name-cell">
                            <FileIcon />
                            <span>{note.name}</span>
                          </div>
                        </td>
                        <td className="note-course-cell">{note.courseName || "—"}</td>
                        <td>
                          <span className="note-semester-badge">{note.semester}</span>
                        </td>
                        <td>
                          <span className={`note-type-badge type-${note.type.toLowerCase()}`}>
                            {note.type}
                          </span>
                        </td>
                        <td className="note-size-cell">{note.size}</td>
                        <td className="note-size-cell">{note.uploaderName || "—"}</td>
                        <td>
                          <span className={`admin-status-badge ${getNoteStatus(note)}`}>
                            {NOTE_STATUS_LABELS[getNoteStatus(note)]}
                          </span>
                        </td>
                        <td>
                          <div className="notes-table-actions">
                            <button
                              type="button"
                              className="note-download-btn"
                              onClick={() => handleDownload(note)}
                            >
                              Download
                            </button>
                            {canDeleteNote(note) && (
                              <button
                                type="button"
                                className="delete-post-btn"
                                onClick={() => handleDeleteNote(note)}
                              >
                                <TrashIcon />
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {uploadModalOpen && (
        <div
          className="post-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notes-upload-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeUploadModal();
          }}
        >
          <div className="post-modal-card admin-modal-card">
            <div className="post-modal-header">
              <h2 id="notes-upload-modal-title" className="admin-modal-title">
                Upload Notes
              </h2>
              <button
                type="button"
                className="post-modal-close"
                aria-label="Close modal"
                onClick={closeUploadModal}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} noValidate>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="notes-course-name">
                  Course Name <span className="upload-required">*</span>
                </label>
                <input
                  ref={courseInputRef}
                  id="notes-course-name"
                  className="upload-field-input"
                  type="text"
                  value={courseName}
                  onChange={(event) => {
                    setCourseName(event.target.value);
                    if (uploadError) setUploadError("");
                  }}
                  placeholder="e.g. Data Structures"
                  required
                />
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="notes-semester">
                  Semester <span className="upload-required">*</span>
                </label>
                <select
                  ref={semesterInputRef}
                  id="notes-semester"
                  className="upload-field-input"
                  value={semester}
                  onChange={(event) => {
                    setSemester(event.target.value);
                    if (uploadError) setUploadError("");
                  }}
                  required
                >
                  <option value="">Select semester</option>
                  {SEMESTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.value}
                    </option>
                  ))}
                </select>
              </div>

              <div
                className={`upload-dropzone${isDragging ? " dragging" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
              >
                <CloudUploadIcon />
                <p className="upload-dropzone-title">Drag and drop your files here or click to browse</p>
                <p className="upload-dropzone-hint">PDF, DOCX, PPTX, ZIP • Max 10MB</p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.pptx,.zip"
                multiple
                hidden
                onChange={handleFileChange}
              />

              {pendingFiles.length > 0 && (
                <ul className="upload-pending-list" aria-label="Selected files">
                  {pendingFiles.map((file, index) => (
                    <li key={`${file.name}-${file.size}-${index}`} className="upload-pending-item">
                      <span className="upload-pending-name">{file.name}</span>
                      <button
                        type="button"
                        className="upload-pending-remove"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => handleRemovePending(index)}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {uploadError && (
                <p className="upload-error" role="alert">
                  {uploadError}
                </p>
              )}

              <div className="post-composer-actions">
                <button type="button" className="post-cancel-btn" onClick={closeUploadModal}>
                  Cancel
                </button>
                <button type="submit" className="post-publish-btn">
                  Upload Notes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
