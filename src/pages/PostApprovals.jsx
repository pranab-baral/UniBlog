import { useCallback, useEffect, useState } from "react";
import SiteHeader from "../components/SiteHeader.jsx";
import { PostStatusBadge } from "../components/PostStatusBadge.jsx";
import { fetchPendingPosts, moderatePostApi } from "../utils/auth.js";

export default function PostApprovals() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [selectedPost, setSelectedPost] = useState(null);
  const [reviewModal, setReviewModal] = useState(null); // { post, action: 'reject' | 'request_changes' }
  const [reviewText, setReviewText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPendingPosts(statusFilter);
      setPosts(Array.isArray(data.posts) ? data.posts : []);
    } catch (error) {
      setFeedback({
        type: "error",
        message: error.message || "Failed to load post approvals.",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  async function handleApprove(post) {
    setIsSubmitting(true);
    try {
      const res = await moderatePostApi(post._id, { action: "approve" });
      setFeedback({ type: "success", message: res.message || "Post approved and published." });
      setSelectedPost(null);
      await loadQueue();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not approve post." });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmitReview(event) {
    event.preventDefault();
    if (!reviewModal || isSubmitting) return;
    if (!reviewText.trim()) {
      setFeedback({
        type: "error",
        message:
          reviewModal.action === "reject"
            ? "A rejection reason is required."
            : "Feedback is required when requesting changes.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await moderatePostApi(reviewModal.post._id, {
        action: reviewModal.action,
        rejectionReason: reviewText.trim(),
      });
      setFeedback({ type: "success", message: res.message || "Review submitted." });
      setReviewModal(null);
      setReviewText("");
      setSelectedPost(null);
      await loadQueue();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not submit review." });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="home-page">
      <SiteHeader />
      <section className="home-content">
        <div className="admin-header-row">
          <div className="saved-header admin-header-copy">
            <h1>Post Approvals</h1>
            <p>Review submitted posts, approve for publication, reject with a reason, or request changes.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="post-cancel-btn"
              onClick={loadQueue}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
            <select
              aria-label="Filter submissions by status"
              className="admin-role-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="pending">Pending Approval</option>
              <option value="changes_requested">Changes Requested</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All Posts</option>
            </select>
          </div>
        </div>

        {feedback.message && (
          <div
            className={`admin-feedback-banner ${feedback.type === "error" ? "error" : "success"}`}
            role="status"
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              className="admin-feedback-close"
              aria-label="Dismiss message"
              onClick={() => setFeedback({ type: "", message: "" })}
            >
              ×
            </button>
          </div>
        )}

        <div className="notes-table-card">
          <table className="notes-table">
            <thead>
              <tr>
                <th scope="col">Post</th>
                <th scope="col">Contributor</th>
                <th scope="col">Category</th>
                <th scope="col">Submitted</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="notes-table-empty">
                    Loading submissions...
                  </td>
                </tr>
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="notes-table-empty">
                    No posts found for this filter.
                  </td>
                </tr>
              ) : (
                posts.map((post) => (
                  <tr key={post._id}>
                    <td>
                      <div className="font-semibold">{post.title}</div>
                      <p className="mt-1 line-clamp-2 text-xs text-ink/60">
                        {post.content?.slice(0, 120)}
                        {post.content?.length > 120 ? "..." : ""}
                      </p>
                    </td>
                    <td>{post.author?.username || post.author?.fullName || "—"}</td>
                    <td>
                      {Array.isArray(post.categories) && post.categories.length > 0
                        ? post.categories.map((c) => c.name || c).join(", ")
                        : "—"}
                    </td>
                    <td>{new Date(post.updatedAt).toLocaleDateString()}</td>
                    <td>
                      <PostStatusBadge status={post.status} />
                    </td>
                    <td>
                      <div className="admin-mod-actions">
                        <button
                          type="button"
                          className="post-cancel-btn admin-remove-btn"
                          onClick={() => setSelectedPost(post)}
                        >
                          View
                        </button>
                        {post.status !== "approved" && (
                          <button
                            type="button"
                            className="post-publish-btn admin-remove-btn"
                            disabled={isSubmitting}
                            onClick={() => handleApprove(post)}
                          >
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          className="post-cancel-btn admin-remove-btn"
                          onClick={() => {
                            setReviewText("");
                            setReviewModal({ post, action: "request_changes" });
                          }}
                        >
                          Request Changes
                        </button>
                        <button
                          type="button"
                          className="admin-mod-btn delete"
                          onClick={() => {
                            setReviewText("");
                            setReviewModal({ post, action: "reject" });
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedPost && (
        <div
          className="post-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPost(null);
          }}
        >
          <div className="post-modal-card admin-modal-card">
            <div className="post-modal-header">
              <h2 className="admin-modal-title">{selectedPost.title}</h2>
              <button
                type="button"
                className="post-modal-close"
                aria-label="Close modal"
                onClick={() => setSelectedPost(null)}
              >
                ×
              </button>
            </div>
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ink/70">
              <PostStatusBadge status={selectedPost.status} />
              <span>By {selectedPost.author?.username || selectedPost.author?.fullName}</span>
              <span>
                •{" "}
                {Array.isArray(selectedPost.categories)
                  ? selectedPost.categories.map((c) => c.name || c).join(", ")
                  : ""}
              </span>
            </div>
            {selectedPost.featuredImageUrl && (
              <img
                src={selectedPost.featuredImageUrl}
                alt={selectedPost.title}
                className="mb-4 max-h-60 w-full rounded-lg object-cover"
              />
            )}
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
              {selectedPost.content}
            </p>
            <div className="post-composer-actions mt-6">
              <button
                type="button"
                className="post-cancel-btn"
                onClick={() => setSelectedPost(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="post-publish-btn"
                disabled={isSubmitting}
                onClick={() => handleApprove(selectedPost)}
              >
                Approve Post
              </button>
            </div>
          </div>
        </div>
      )}

      {reviewModal && (
        <div
          className="post-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReviewModal(null);
          }}
        >
          <div className="post-modal-card admin-modal-card">
            <div className="post-modal-header">
              <h2 className="admin-modal-title">
                {reviewModal.action === "reject" ? "Reject Post" : "Request Changes"}
              </h2>
              <button
                type="button"
                className="post-modal-close"
                aria-label="Close modal"
                onClick={() => setReviewModal(null)}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSubmitReview}>
              <p className="mb-3 text-sm text-ink/70">
                Post: <strong>{reviewModal.post.title}</strong>
              </p>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="review-reason">
                  {reviewModal.action === "reject" ? "Rejection Reason" : "Feedback for Contributor"}{" "}
                  <span className="upload-required">*</span>
                </label>
                <textarea
                  id="review-reason"
                  className="upload-field-input"
                  rows={4}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Provide clear feedback..."
                  required
                />
              </div>
              <div className="post-composer-actions">
                <button
                  type="button"
                  className="post-cancel-btn"
                  onClick={() => setReviewModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={
                    reviewModal.action === "reject" ? "admin-mod-btn delete" : "post-publish-btn"
                  }
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Submitting..."
                    : reviewModal.action === "reject"
                      ? "Confirm Reject"
                      : "Send Feedback"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
