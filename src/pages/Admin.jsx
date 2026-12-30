import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import PostReaderModal from "../components/PostReaderModal.jsx";
import {
  ROLE_LABELS,
  getCurrentUser,
  loadRoleRegistry,
  normalizeEmail,
} from "../utils/authStorage.js";
import {
  fetchPendingPosts,
  fetchUsers,
  moderatePostApi,
} from "../utils/auth.js";
import {
  POSTS_CHANGED_EVENT,
  getPostStatus,
  loadPosts,
  savePosts,
} from "../utils/postStorage.js";
import {
  NOTES_CHANGED_EVENT,
  getNoteStatus,
  loadNotes,
  removeNote,
  saveNotes,
  setNoteStatus,
} from "../utils/notesStorage.js";
import { triggerUrlDownload } from "../utils/fileHelpers.js";

function PendingPostIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6" />
      <path d="M9 17h3" />
    </svg>
  );
}

function PendingNoteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9.5" cy="8.5" r="3" />
      <path d="M3.8 19c.6-3 2.7-4.7 5.7-4.7s5.1 1.7 5.7 4.7" />
      <path d="M16.5 6.2a2.7 2.7 0 0 1 0 5.1" />
      <path d="M17.5 14.5c1.7.5 2.9 1.9 3.3 4.5" />
    </svg>
  );
}

export default function Admin() {
  const currentUser = getCurrentUser();
  const [searchParams] = useSearchParams();
  const [registry] = useState(loadRoleRegistry);
  const [posts, setPosts] = useState(loadPosts);
  const [pendingDbPosts, setPendingDbPosts] = useState([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [pendingError, setPendingError] = useState("");
  const [totalUsersCount, setTotalUsersCount] = useState(registry.length);
  const [notes, setNotes] = useState(loadNotes);
  const [reviewPanel, setReviewPanel] = useState(null);
  const [activePost, setActivePost] = useState(null);

  const loadPendingFromApi = useCallback(async () => {
    if (currentUser?.role !== "admin" && currentUser?.role !== "subadmin") return;
    setPendingLoading(true);
    setPendingError("");
    try {
      const data = await fetchPendingPosts("pending");
      setPendingDbPosts(Array.isArray(data.posts) ? data.posts : []);
    } catch (error) {
      setPendingError(error.message || "Failed to load pending posts.");
    } finally {
      setPendingLoading(false);
    }
  }, [currentUser?.role]);

  useEffect(() => {
    loadPendingFromApi();
    if (currentUser?.role === "admin") {
      fetchUsers()
        .then((data) => {
          if (Array.isArray(data.users)) setTotalUsersCount(data.users.length);
        })
        .catch(() => {
          // keep fallback count
        });
    }
  }, [currentUser?.role, loadPendingFromApi]);

  useEffect(() => {
    function handlePostsChanged() {
      setPosts(loadPosts());
    }
    function handleNotesChanged() {
      setNotes(loadNotes());
    }
    window.addEventListener(POSTS_CHANGED_EVENT, handlePostsChanged);
    window.addEventListener(NOTES_CHANGED_EVENT, handleNotesChanged);
    return () => {
      window.removeEventListener(POSTS_CHANGED_EVENT, handlePostsChanged);
      window.removeEventListener(NOTES_CHANGED_EVENT, handleNotesChanged);
    };
  }, []);

  useEffect(() => {
    const review = searchParams.get("review");
    if (review === "posts" || review === "notes") setReviewPanel(review);
  }, [searchParams]);

  const pendingPostsCount = pendingDbPosts.length;

  const pendingNotesCount = useMemo(
    () => notes.filter((note) => getNoteStatus(note) === "pending").length,
    [notes]
  );

  const pendingPosts = pendingDbPosts;

  const pendingNotes = useMemo(
    () => notes.filter((note) => getNoteStatus(note) === "pending"),
    [notes]
  );

  async function handleModerateDbPost(postId, action) {
    let rejectionReason = "";
    if (action === "reject" || action === "request_changes") {
      const promptLabel =
        action === "reject"
          ? "Enter a rejection reason for the contributor:"
          : "Enter feedback for requested changes:";
      const entered = window.prompt(promptLabel, "");
      if (entered === null || !entered.trim()) return;
      rejectionReason = entered.trim();
    }
    try {
      await moderatePostApi(postId, { action, rejectionReason });
      await loadPendingFromApi();
      window.dispatchEvent(new Event(POSTS_CHANGED_EVENT));
    } catch (error) {
      setPendingError(error.message || "Could not update post status.");
    }
  }

  function updatePostComments(postId, update) {
    const nextPosts = posts.map((post) => (post.id === postId ? update(post) : post));
    savePosts(nextPosts);
    setPosts(nextPosts);
    setActivePost((post) => (post?.id === postId ? update(post) : post));
    window.dispatchEvent(new Event(POSTS_CHANGED_EVENT));
  }

  function editComment(postId, commentId, content) {
    updatePostComments(postId, (post) => ({
      ...post,
      commentThreads: (post.commentThreads || []).map((comment) =>
        comment.id === commentId
          ? { ...comment, content, editedAt: new Date().toISOString() }
          : comment
      ),
    }));
  }

  function deleteComment(postId, commentId) {
    updatePostComments(postId, (post) => {
      const comments = post.commentThreads || [];
      const hasReplies = comments.some((comment) => comment.parentId === commentId);
      return {
        ...post,
        comments: hasReplies
          ? post.comments
          : Math.max(0, (Number(post.comments) || 0) - 1),
        commentThreads: hasReplies
          ? comments.map((comment) =>
              comment.id === commentId
                ? {
                    ...comment,
                    author: "Deleted user",
                    authorEmail: "",
                    content: "This comment was deleted.",
                    deleted: true,
                  }
                : comment
            )
          : comments.filter((comment) => comment.id !== commentId),
      };
    });
  }

  function updateNoteStatus(noteId, status) {
    const nextNotes = setNoteStatus(notes, noteId, status);
    saveNotes(nextNotes);
    setNotes(nextNotes);
    window.dispatchEvent(new Event(NOTES_CHANGED_EVENT));
  }

  function deleteNote(note) {
    if (!confirm(`Are you sure you want to delete "${note.name}"?`)) return;
    const nextNotes = removeNote(notes, note.id);
    saveNotes(nextNotes);
    setNotes(nextNotes);
    window.dispatchEvent(new Event(NOTES_CHANGED_EVENT));
  }

  const topContributors = useMemo(() => {
    const registryByEmail = new Map(
      registry.map((entry) => [normalizeEmail(entry.email), entry])
    );
    const statsByKey = new Map();

    function ensureEntry(rawEmail, rawName, fallbackRole) {
      const normalized = normalizeEmail(rawEmail);
      const name = String(rawName || "").trim();
      const key = normalized || `name:${name.toLowerCase()}`;
      if (!key || key === "name:") return null;

      if (!statsByKey.has(key)) {
        const regEntry = normalized ? registryByEmail.get(normalized) : null;
        statsByKey.set(key, {
          key,
          email: normalized,
          name: regEntry?.fullName || name || normalized || "Unknown",
          role: regEntry?.role || fallbackRole || "",
          postsCount: 0,
          notesCount: 0,
          total: 0,
        });
      }
      return statsByKey.get(key);
    }

    posts.forEach((post) => {
      if (getPostStatus(post) === "rejected") return;
      const entry = ensureEntry(post.authorEmail, post.author, post.authorRole);
      if (!entry) return;
      entry.postsCount += 1;
      entry.total += 1;
    });

    notes.forEach((note) => {
      if (getNoteStatus(note) === "rejected") return;
      const entry = ensureEntry(note.uploaderEmail, note.uploaderName, "");
      if (!entry) return;
      entry.notesCount += 1;
      entry.total += 1;
    });

    return Array.from(statsByKey.values())
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
      .slice(0, 5);
  }, [posts, notes, registry]);

  if (currentUser?.role !== "admin" && currentUser?.role !== "subadmin") {
    return (
      <main className="home-page">
        <SiteHeader />
        <section className="home-content">
          <div className="posts-empty-state">
            <h2>Admin Access Required</h2>
            <p>Only administrators and sub-admins can access the admin dashboard.</p>
            <div className="admin-denied-actions">
              <Link className="new-post-btn admin-link-btn" to="/home">
                Back to Home
              </Link>
              <Link className="post-cancel-btn admin-link-btn" to="/login">
                Sign in as Admin or Sub-admin
              </Link>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="home-page">
      <SiteHeader />
      <section className="home-content">
        <div className="saved-header">
          <h1>Admin Dashboard</h1>
          <p>Monitor pending approvals, total users, and top contributors.</p>
        </div>

        <div className="admin-stats-grid" aria-label="Dashboard overview">
          <button
            type="button"
            className="admin-stat-card admin-stat-card-btn"
            onClick={() => setReviewPanel("posts")}
          >
            <div className="admin-stat-icon pending-posts">
              <PendingPostIcon />
            </div>
            <div className="admin-stat-content">
              <p className="admin-stat-label">Total Posts Pending</p>
              <p className="admin-stat-value">{pendingPostsCount}</p>
            </div>
          </button>

          <button
            type="button"
            className="admin-stat-card admin-stat-card-btn"
            onClick={() => setReviewPanel("notes")}
          >
            <div className="admin-stat-icon pending-notes">
              <PendingNoteIcon />
            </div>
            <div className="admin-stat-content">
              <p className="admin-stat-label">Total Notes Pending</p>
              <p className="admin-stat-value">{pendingNotesCount}</p>
            </div>
          </button>

          <div className="admin-stat-card">
            <div className="admin-stat-icon total-users">
              <UsersIcon />
            </div>
            <div className="admin-stat-content">
              <p className="admin-stat-label">Total Users</p>
              <p className="admin-stat-value">{totalUsersCount}</p>
            </div>
          </div>
        </div>

        <section className="admin-dashboard-card" aria-label="Top Contributors">
          <h2 className="admin-section-title">Top Contributors</h2>
          {topContributors.length === 0 ? (
            <p className="admin-empty-copy">No contributions yet.</p>
          ) : (
            <ul className="admin-contributors-list">
              {topContributors.map((contributor, index) => (
                <li key={contributor.key} className="admin-contributor-row">
                  <span className="admin-contributor-rank">#{index + 1}</span>
                  <div className="admin-contributor-avatar" aria-hidden="true">
                    {contributor.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="admin-contributor-info">
                    <div className="admin-contributor-name-row">
                      <span className="admin-contributor-name">{contributor.name}</span>
                      {contributor.role && (
                        <span className={`profile-role-badge role-${contributor.role}`}>
                          {ROLE_LABELS[contributor.role] || contributor.role}
                        </span>
                      )}
                    </div>
                    <p className="admin-contributor-meta">
                      {contributor.email ? `${contributor.email} · ` : ""}
                      {contributor.postsCount} post{contributor.postsCount === 1 ? "" : "s"} ·{" "}
                      {contributor.notesCount} note{contributor.notesCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span className="admin-contributor-total">
                    {contributor.total} {contributor.total === 1 ? "contribution" : "contributions"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>

      {reviewPanel && (
        <div
          className="post-modal-backdrop"
          role="presentation"
          onClick={() => setReviewPanel(null)}
        >
          <section
            className="post-modal-card admin-review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-review-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="post-modal-header">
              <h2 id="admin-review-title">
                {reviewPanel === "posts" ? "Pending Posts" : "Pending Notes"}
              </h2>
              <button
                type="button"
                className="post-modal-close"
                aria-label="Close review"
                onClick={() => setReviewPanel(null)}
              >
                ×
              </button>
            </div>

            {reviewPanel === "posts" ? (
              pendingLoading ? (
                <p className="admin-empty-copy">Loading pending posts...</p>
              ) : pendingError ? (
                <p className="upload-error" role="alert">{pendingError}</p>
              ) : pendingPosts.length === 0 ? (
                <div className="admin-empty-copy">
                  <p>No posts pending review.</p>
                  <Link className="mt-3 inline-block font-semibold text-moss-700 hover:underline" to="/admin/approvals">
                    Open full Post Approvals
                  </Link>
                </div>
              ) : (
                <div className="admin-review-list">
                  {pendingPosts.map((post) => (
                    <article key={post._id} className="admin-review-item">
                      <div className="admin-review-details">
                        <h3>{post.title}</h3>
                        <p>
                          By {post.author?.username || post.author?.fullName || "Unknown"} ·{" "}
                          {new Date(post.createdAt || post.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="admin-review-actions">
                        <Link
                          className="post-modal-edit-btn"
                          to="/admin/approvals"
                          onClick={() => setReviewPanel(null)}
                        >
                          View Details
                        </Link>
                        <button
                          type="button"
                          className="post-modal-reject-btn"
                          onClick={() => handleModerateDbPost(post._id, "reject")}
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          className="post-modal-approve-btn"
                          onClick={() => handleModerateDbPost(post._id, "approve")}
                        >
                          Approve
                        </button>
                      </div>
                    </article>
                  ))}
                  <div className="mt-2 text-right">
                    <Link
                      className="text-sm font-semibold text-moss-700 hover:underline"
                      to="/admin/approvals"
                      onClick={() => setReviewPanel(null)}
                    >
                      Open full Post Approvals dashboard →
                    </Link>
                  </div>
                </div>
              )
            ) : pendingNotes.length === 0 ? (
              <p className="admin-empty-copy">No notes pending review.</p>
            ) : (
              <div className="admin-review-list">
                {pendingNotes.map((note) => (
                  <article key={note.id} className="admin-review-item">
                    <div className="admin-review-details">
                      <h3>{note.name}</h3>
                      <p>
                        {note.uploaderName || "Unknown uploader"} · {note.courseName || note.course || "No subject"} · {note.semester}
                      </p>
                    </div>
                    <div className="admin-review-actions">
                      {note.url && (
                        <button
                          type="button"
                          className="post-modal-edit-btn"
                          onClick={() => triggerUrlDownload(note.url, note.fileName || note.name)}
                        >
                          Download
                        </button>
                      )}
                      <button
                        type="button"
                        className="post-modal-reject-btn"
                        onClick={() => updateNoteStatus(note.id, "rejected")}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="post-modal-approve-btn"
                        onClick={() => updateNoteStatus(note.id, "approved")}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="delete-post-btn"
                        onClick={() => deleteNote(note)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <PostReaderModal
        key={activePost?.id || "post-reader"}
        post={activePost}
        currentUserEmail={currentUser?.email || ""}
        currentUserRole={currentUser?.role || ""}
        onApprove={(post) => {
          handleModerateDbPost(post._id || post.id, "approve");
          setActivePost(null);
        }}
        onReject={(post) => {
          handleModerateDbPost(post._id || post.id, "reject");
          setActivePost(null);
        }}
        onEditComment={editComment}
        onDeleteComment={deleteComment}
        onClose={() => setActivePost(null)}
      />
    </main>
  );
}
