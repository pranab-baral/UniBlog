import { useCallback, useEffect, useState } from "react";
import SiteHeader from "../components/SiteHeader.jsx";
import { PostStatusBadge } from "../components/PostStatusBadge.jsx";
import { getCurrentUser } from "../utils/authStorage.js";
import {
  createCategoryApi,
  createPostApi,
  deletePostApi,
  fetchCategories,
  fetchMyPosts,
  submitPostApi,
  updatePostApi,
} from "../utils/auth.js";

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "draft", label: "Drafts" },
  { id: "pending", label: "Pending Approval" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "changes_requested", label: "Changes Requested" },
];

export default function MyPosts() {
  const currentUser = getCurrentUser();
  const canCreateCategory =
    currentUser?.role === "admin" || currentUser?.role === "subadmin";

  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // Composer state
  const [editingPost, setEditingPost] = useState(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [featuredImageUrl, setFeaturedImageUrl] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [postData, catData] = await Promise.all([
        fetchMyPosts(activeTab),
        fetchCategories(),
      ]);
      setPosts(Array.isArray(postData.posts) ? postData.posts : []);
      setCategories(Array.isArray(catData.categories) ? catData.categories : []);
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Failed to load posts." });
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function resetForm() {
    setEditingPost(null);
    setTitle("");
    setContent("");
    setSelectedCategories([]);
    setFeaturedImageUrl("");
  }

  function startEditing(post) {
    setEditingPost(post);
    setTitle(post.title || "");
    setContent(post.content || "");
    setFeaturedImageUrl(post.featuredImageUrl || "");
    setSelectedCategories(
      Array.isArray(post.categories) ? post.categories.map((c) => c._id || c) : []
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleCategory(catId) {
    setSelectedCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  async function handleAddCategory() {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    try {
      const res = await createCategoryApi({ name: trimmed });
      setCategories((prev) => [...prev, res.category]);
      setSelectedCategories((prev) => [...prev, res.category._id]);
      setNewCategoryName("");
      setFeedback({ type: "success", message: `Category "${res.category.name}" created.` });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not create category." });
    }
  }

  async function handleSave(targetStatus) {
    if (isSaving) return;
    setFeedback({ type: "", message: "" });

    if (title.trim().length < 3) {
      setFeedback({ type: "error", message: "Post title must be at least 3 characters." });
      return;
    }
    if (content.trim().length < 10) {
      setFeedback({ type: "error", message: "Post content must be at least 10 characters." });
      return;
    }
    if (targetStatus === "pending" && selectedCategories.length === 0) {
      setFeedback({
        type: "error",
        message: "Please select at least one category before submitting for approval.",
      });
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        title: title.trim(),
        content: content.trim(),
        categories: selectedCategories,
        featuredImageUrl: featuredImageUrl.trim(),
        status: targetStatus,
      };
      const res = editingPost
        ? await updatePostApi(editingPost._id, payload)
        : await createPostApi(payload);

      resetForm();
      setFeedback({
        type: "success",
        message:
          res.message ||
          (targetStatus === "pending"
            ? "Your post has been submitted and is awaiting approval."
            : "Post saved as draft."),
      });
      await loadData();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not save post." });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleResubmit(postId) {
    try {
      const res = await submitPostApi(postId);
      setFeedback({
        type: "success",
        message: res.message || "Your post has been submitted and is awaiting approval.",
      });
      await loadData();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not submit post." });
    }
  }

  async function handleDelete(postId) {
    try {
      await deletePostApi(postId);
      setFeedback({ type: "success", message: "Post deleted successfully." });
      await loadData();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not delete post." });
    }
  }

  return (
    <main className="home-page">
      <SiteHeader />
      <section className="home-content">
        <div className="saved-header admin-header-copy">
          <h1>My Posts</h1>
          <p>
            Create drafts, submit posts for Admin or Sub-admin approval, and review feedback on
            your submissions.
          </p>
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

        <div className="notes-table-card mb-6 p-6">
          <h2 className="admin-section-title mb-4">
            {editingPost ? "Edit Post" : "Create New Post"}
          </h2>
          <div className="space-y-4">
            <div className="upload-field">
              <label className="upload-field-label" htmlFor="mypost-title">
                Title <span className="upload-required">*</span>
              </label>
              <input
                id="mypost-title"
                className="upload-field-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter post title"
              />
            </div>

            <div className="upload-field">
              <label className="upload-field-label" htmlFor="mypost-image">
                Featured Image URL
              </label>
              <input
                id="mypost-image"
                className="upload-field-input"
                type="url"
                value={featuredImageUrl}
                onChange={(e) => setFeaturedImageUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
              />
            </div>

            <div className="upload-field">
              <label className="upload-field-label">Categories</label>
              {categories.length === 0 ? (
                <p className="text-sm text-ink/60">
                  No categories available yet. Ask an Admin or Sub-admin to add one.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const selected = selectedCategories.includes(cat._id);
                    return (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() => toggleCategory(cat._id)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          selected
                            ? "border-moss-600 bg-moss-600 text-white"
                            : "border-line bg-white text-ink/80 hover:border-moss-500"
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {canCreateCategory && (
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    className="upload-field-input"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="New category name"
                  />
                  <button
                    type="button"
                    className="post-cancel-btn whitespace-nowrap"
                    onClick={handleAddCategory}
                  >
                    + Add Category
                  </button>
                </div>
              )}
            </div>

            <div className="upload-field">
              <label className="upload-field-label" htmlFor="mypost-content">
                Content <span className="upload-required">*</span>
              </label>
              <textarea
                id="mypost-content"
                className="upload-field-input"
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your article content here..."
              />
            </div>

            <div className="post-composer-actions">
              {editingPost && (
                <button type="button" className="post-cancel-btn" onClick={resetForm}>
                  Cancel Edit
                </button>
              )}
              <button
                type="button"
                className="post-cancel-btn"
                disabled={isSaving}
                onClick={() => handleSave("draft")}
              >
                Save Draft
              </button>
              <button
                type="button"
                className="post-publish-btn"
                disabled={isSaving}
                onClick={() => handleSave("pending")}
              >
                {isSaving ? "Submitting..." : "Submit for Approval"}
              </button>
            </div>
          </div>
        </div>

        <div className="category-row mb-4" aria-label="Post status filters">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={activeTab === tab.id ? "selected" : ""}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="notes-table-card">
          <table className="notes-table">
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Categories</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="notes-table-empty">
                    Loading posts...
                  </td>
                </tr>
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="notes-table-empty">
                    No posts found in this view.
                  </td>
                </tr>
              ) : (
                posts.map((post) => (
                  <tr key={post._id}>
                    <td>
                      <div className="font-semibold">{post.title}</div>
                      {post.rejectionReason &&
                        (post.status === "rejected" || post.status === "changes_requested") && (
                          <p
                            className={`mt-1 text-xs ${
                              post.status === "rejected" ? "text-red-700" : "text-blue-700"
                            }`}
                          >
                            <strong>
                              {post.status === "rejected" ? "Rejection reason:" : "Reviewer feedback:"}
                            </strong>{" "}
                            {post.rejectionReason}
                          </p>
                        )}
                    </td>
                    <td>
                      {Array.isArray(post.categories) && post.categories.length > 0
                        ? post.categories.map((c) => c.name || c).join(", ")
                        : "—"}
                    </td>
                    <td>
                      <PostStatusBadge status={post.status} />
                    </td>
                    <td>{new Date(post.updatedAt).toLocaleDateString()}</td>
                    <td>
                      <div className="admin-mod-actions">
                        <button
                          type="button"
                          className="post-cancel-btn admin-remove-btn"
                          onClick={() => startEditing(post)}
                        >
                          Edit
                        </button>
                        {["draft", "rejected", "changes_requested"].includes(post.status) && (
                          <button
                            type="button"
                            className="post-publish-btn admin-remove-btn"
                            onClick={() => handleResubmit(post._id)}
                          >
                            Submit
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-mod-btn delete"
                          onClick={() => handleDelete(post._id)}
                        >
                          Delete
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
    </main>
  );
}
