import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import PostCard, { AttachmentIcon } from "../components/PostCard.jsx";
import PostReaderModal from "../components/PostReaderModal.jsx";
import { trackActivity } from "../analytics/activityLog.ts";
import {
  OTHER_TAG_VALUE,
  POSTS_CHANGED_EVENT,
  TAG_OPTIONS,
  filterPostsByQuery,
  isPostVisibleTo,
  loadLikedPostIds,
  loadPosts,
  loadSavedPostIds,
  saveLikedPostIds,
  savePosts,
  saveSavedPostIds,
} from "../utils/postStorage.js";
import { formatFileSize, getFileExtension } from "../utils/fileHelpers.js";
import { ROLE_LABELS, getCurrentUser } from "../utils/authStorage.js";
import { createPostApi, fetchApprovedPosts, fetchCategories, getStoredAuth } from "../utils/auth.js";

const ALLOWED_ATTACHMENT_TYPES = new Set([
  "PDF",
  "DOC",
  "DOCX",
  "PNG",
  "JPG",
  "JPEG",
  "GIF",
  "WEBP",
  "SVG",
]);
const ATTACHMENT_ACCEPT = ".pdf,.doc,.docx,.png,.jpg,.jpeg,.gif,.webp,.svg";
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const CATEGORIES = ["All posts", "Recommended", "Following"];

function parseBlogLink(rawValue) {
  const trimmed = rawValue.trim();
  if (!trimmed) return { valid: true, url: "" };

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) {
    return { valid: false, url: "" };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return { valid: false, url: "" };
    }
    return { valid: true, url: parsed.href };
  } catch {
    return { valid: false, url: "" };
  }
}

export default function Home() {
  const location = useLocation();
  const currentUser = getCurrentUser() || location.state?.registeredUser || null;
  const userRole = currentUser?.role || "visitor";
  const isVisitor = userRole === "visitor";
  const canPublish = !isVisitor;

  const [category, setCategory] = useState("All posts");
  const [selectedTopic, setSelectedTopic] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState("");
  const [posts, setPosts] = useState(loadPosts);
  const [savedIds, setSavedIds] = useState(loadSavedPostIds);
  const [likedIds, setLikedIds] = useState(() => loadLikedPostIds(currentUser));
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [tag, setTag] = useState(TAG_OPTIONS[0].label);
  const [customTag, setCustomTag] = useState("");
  const [content, setContent] = useState("");
  const [blogLink, setBlogLink] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [editingPostId, setEditingPostId] = useState(null);
  const [apiCategories, setApiCategories] = useState([]);
  const [approvedDbPosts, setApprovedDbPosts] = useState([]);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((data) => {
        if (active && Array.isArray(data.categories)) setApiCategories(data.categories);
      })
      .catch(() => {});
    fetchApprovedPosts()
      .then((data) => {
        if (active && Array.isArray(data.posts)) setApprovedDbPosts(data.posts);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [formError, setFormError] = useState("");
  const [activePost, setActivePost] = useState(null);
  const [focusCommentInput, setFocusCommentInput] = useState(false);

  function handleReadMore(post, focusComments = false) {
    trackActivity("view", post.id);
    setFocusCommentInput(focusComments);
    setActivePost(post);
  }
  const attachmentInputRef = useRef(null);
  const objectUrlsRef = useRef([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    savePosts(posts);
  }, [posts]);

  useEffect(() => {
    saveSavedPostIds(savedIds);
  }, [savedIds]);

  useEffect(() => {
    saveLikedPostIds(currentUser, likedIds);
  }, [currentUser, likedIds]);

  useEffect(() => {
    function handlePostsChanged() {
      setPosts(loadPosts());
    }
    window.addEventListener(POSTS_CHANGED_EVENT, handlePostsChanged);
    return () => window.removeEventListener(POSTS_CHANGED_EVENT, handlePostsChanged);
  }, []);

  function handleToggleSave(postId) {
    const wasSaved = savedIds.includes(postId);
    setSavedIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
    setFeedback(wasSaved ? "Removed post from Saved." : "Saved post for later.");
  }

  function updatePostEngagement(postId, update) {
    setPosts((prev) => prev.map((post) => (post.id === postId ? update(post) : post)));
    setActivePost((prev) => (prev?.id === postId ? update(prev) : prev));
  }

  function handleToggleLike(postId) {
    const wasLiked = likedIds.includes(postId);
    setLikedIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
    updatePostEngagement(postId, (post) => ({
      ...post,
      likes: Math.max(0, (Number(post.likes) || 0) + (wasLiked ? -1 : 1)),
    }));
  }

  function handleAddComment(postId, content, parentId) {
    const comment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      author: currentUser?.fullName?.trim() || ROLE_LABELS[userRole] || "Visitor",
      authorEmail: currentUser?.email || "",
      content,
      parentId,
      createdAt: new Date().toISOString(),
    };
    updatePostEngagement(postId, (post) => ({
      ...post,
      comments: (Number(post.comments) || 0) + 1,
      commentThreads: [...(post.commentThreads || []), comment],
    }));
  }

  function handleEditComment(postId, commentId, content) {
    updatePostEngagement(postId, (post) => ({
      ...post,
      commentThreads: (post.commentThreads || []).map((comment) =>
        comment.id === commentId
          ? { ...comment, content, editedAt: new Date().toISOString() }
          : comment
      ),
    }));
  }

  function handleDeleteComment(postId, commentId) {
    updatePostEngagement(postId, (post) => {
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

  function addAttachments(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const validFiles = [];
    const errors = [];

    files.forEach((file) => {
      const ext = getFileExtension(file.name);
      if (!ALLOWED_ATTACHMENT_TYPES.has(ext)) {
        errors.push(`"${file.name}" is not supported. Only PDF, image, and DOC/DOCX files are allowed.`);
        return;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        errors.push(`"${file.name}" exceeds the 25MB limit.`);
        return;
      }
      validFiles.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        type: ext || "FILE",
        size: formatFileSize(file.size),
        file,
      });
    });

    if (validFiles.length > 0) {
      setAttachments((prev) => [...prev, ...validFiles]);
    }
    setFormError(errors[0] || "");
  }

  function handleAttachmentChange(event) {
    addAttachments(event.target.files);
    event.target.value = "";
  }

  function handleAttachmentDrop(event) {
    event.preventDefault();
    setIsDraggingFiles(false);
    addAttachments(event.dataTransfer.files);
  }

  function handleRemoveAttachment(indexToRemove) {
    setAttachments((prev) => prev.filter((_, index) => index !== indexToRemove));
  }

  function resetComposer() {
    setEditingPostId(null);
    setTitle("");
    setTag(TAG_OPTIONS[0].label);
    setCustomTag("");
    setContent("");
    setBlogLink("");
    setAttachments([]);
    setFormError("");
    setComposerOpen(false);
  }

  function handleStartEdit(post) {
    const isPresetTag = TAG_OPTIONS.some((option) => option.label === post.tag);
    setEditingPostId(post.id);
    setTitle(post.title);
    if (isPresetTag) {
      setTag(post.tag);
      setCustomTag("");
    } else {
      setTag(OTHER_TAG_VALUE);
      setCustomTag(post.tag);
    }
    setContent(post.content);
    setBlogLink(post.blogLink || "");
    setAttachments(post.attachments || []);
    setFormError("");
    setActivePost(null);
    setComposerOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handlePublish(event) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const finalTag = tag === OTHER_TAG_VALUE ? customTag.trim() : tag;
    const trimmedContent = content.trim();
    const parsedLink = parseBlogLink(blogLink);

    if (!trimmedTitle) {
      setFormError("Please enter a blog title.");
      return;
    }
    if (!finalTag) {
      setFormError("Please enter a custom topic.");
      return;
    }
    if (!trimmedContent) {
      setFormError("Please write your blog post content.");
      return;
    }
    if (!parsedLink.valid) {
      setFormError("Please enter a valid blog URL (e.g. https://example.com/post).");
      return;
    }

    const { token } = getStoredAuth();
    if (!editingPostId && token) {
      try {
        const matchedCategory = apiCategories.find(
          (cat) => cat.name?.toLowerCase() === finalTag.toLowerCase()
        );
        const categoryIds = matchedCategory
          ? [matchedCategory._id]
          : apiCategories[0]
            ? [apiCategories[0]._id]
            : [];
        if (categoryIds.length === 0) {
          setFormError(
            "No MongoDB category exists yet. Create a category first or submit via My Posts."
          );
          return;
        }

        const apiStatus = userRole === "admin" || userRole === "subadmin" ? "approved" : "pending";
        const res = await createPostApi({
          title: trimmedTitle,
          content: trimmedContent,
          categories: categoryIds,
          featuredImageUrl: parsedLink.url,
          status: apiStatus,
        });

        if (res.post?.status === "approved") {
          setApprovedDbPosts((prev) => [res.post, ...prev]);
        }
        setFeedback(
          apiStatus === "approved"
            ? "Post published successfully."
            : "Your post has been submitted to MongoDB and is awaiting admin approval."
        );
        resetComposer();
        return;
      } catch (error) {
        setFormError(error.message || "Could not submit post to the server.");
        return;
      }
    }

    const postAttachments = attachments.map((item) => {
      if (item.url) {
        return item;
      }
      const url = item.file ? URL.createObjectURL(item.file) : undefined;
      if (url) {
        objectUrlsRef.current.push(url);
      }
      return {
        id: item.id,
        name: item.name,
        type: item.type,
        size: item.size,
        url,
      };
    });

    if (editingPostId) {
      setPosts((prev) =>
        prev.map((post) =>
          post.id === editingPostId
            ? {
              ...post,
              title: trimmedTitle,
              tag: finalTag,
              content: trimmedContent,
              blogLink: parsedLink.url,
              attachments: postAttachments,
            }
            : post
        )
      );
      setFeedback("Post changes saved.");
      resetComposer();
      return;
    }

    const formattedDate = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const newPost = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: trimmedTitle,
      author: currentUser?.fullName?.trim() || ROLE_LABELS[userRole] || "Student",
      authorEmail: currentUser?.email || "",
      authorRole: userRole,
      tag: finalTag,
      content: trimmedContent,
      blogLink: parsedLink.url,
      attachments: postAttachments,
      date: formattedDate,
      comments: 0,
      commentThreads: [],
      likes: 0,
      section: "All posts",
      status: userRole === "admin" || userRole === "subadmin" ? "approved" : "pending",
    };

    setPosts((prev) => [newPost, ...prev]);
    setCategory("All posts");
    setSelectedTopic("all");
    setFeedback(
      userRole === "admin"
        ? "Post published successfully."
        : "Post submitted and is pending admin review."
    );
    resetComposer();
  }

  function canEditPost(post) {
    if (userRole === "visitor") return false;
    if (userRole === "admin" || userRole === "subadmin") {
      return Boolean(currentUser?.email && post.authorEmail === currentUser.email);
    }
    if (!post.authorEmail) return true;
    return post.authorEmail === currentUser?.email;
  }

  function canDeletePost(post) {
    if (userRole === "visitor") return false;
    if (userRole === "admin" || userRole === "subadmin") return true;
    if (!post.authorEmail) return false;
    return post.authorEmail === currentUser?.email;
  }

  function handleDeletePost(post) {
    if (!confirm(`Are you sure you want to delete "${post.title}"?`)) return;
    setPosts((prev) => prev.filter((p) => p.id !== post.id));
    if (editingPostId === post.id) resetComposer();
    if (activePost?.id === post.id) setActivePost(null);
    setFeedback("Post deleted.");
  }

  const mappedApprovedDbPosts = approvedDbPosts.map((post) => ({
    id: post._id,
    title: post.title,
    author: post.author?.fullName || post.author?.username || "Contributor",
    authorEmail: post.author?.email || "",
    authorRole: post.author?.role || "contributor",
    tag: Array.isArray(post.categories) && post.categories[0]?.name ? post.categories[0].name : "General",
    content: post.content,
    blogLink: post.featuredImageUrl || "",
    attachments: [],
    date: new Date(post.publishedAt || post.createdAt).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    comments: post.commentsCount || 0,
    commentThreads: [],
    likes: post.likesCount || 0,
    section: "All posts",
    status: "approved",
  }));

  const savedSet = new Set(savedIds);
  const categoryPosts = [...mappedApprovedDbPosts, ...posts].filter(
    (post) =>
      (category === "All posts" || post.section === category) &&
      isPostVisibleTo(post, currentUser)
  );
  const availableTopics = Array.from(
    new Set([
      ...TAG_OPTIONS.map((option) => option.label),
      ...categoryPosts.map((post) => post.tag).filter(Boolean),
    ])
  );
  const topicPosts =
    selectedTopic === "all"
      ? categoryPosts
      : categoryPosts.filter((post) => post.tag === selectedTopic);
  const visiblePosts = filterPostsByQuery(topicPosts, searchQuery).filter(
    (post) => post.id !== editingPostId
  );
  const normalizedQuery = searchQuery.trim();
  const editingPost = editingPostId
    ? posts.find((post) => post.id === editingPostId)
    : null;

  return (
    <main className="home-page">
      <SiteHeader searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <section className="home-content">
        <div className="home-toolbar">
          <div className="category-row" aria-label="Article categories">
            {CATEGORIES.map((item) => (
              <button
                type="button"
                key={item}
                className={category === item ? "selected" : ""}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>

          {canPublish && (
            <button
              type="button"
              className="new-post-btn"
              onClick={() => {
                if (composerOpen) {
                  resetComposer();
                } else {
                  setComposerOpen(true);
                }
              }}
            >
              {composerOpen ? "Close" : "+ New Post"}
            </button>
          )}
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

        <div className="notes-filter-row home-topic-row">
          <div className="notes-filter-bar compact" role="group" aria-label="Filter articles by topic">
            <button
              type="button"
              className={`notes-filter-pill${selectedTopic === "all" ? " active" : ""}`}
              onClick={() => setSelectedTopic("all")}
            >
              <span>All Topics</span>
            </button>
            {availableTopics.map((topic) => (
              <button
                key={topic}
                type="button"
                className={`notes-filter-pill${selectedTopic === topic ? " active" : ""}`}
                onClick={() => setSelectedTopic(topic)}
              >
                <span>{topic}</span>
              </button>
            ))}
          </div>
          <span className="results-count">
            {visiblePosts.length} post{visiblePosts.length === 1 ? "" : "s"}
          </span>
        </div>

        {canPublish && composerOpen && (
          <form className="post-composer-card" onSubmit={handlePublish} noValidate>
            <h2>{editingPostId ? "Edit Blog Post" : "Write a Blog Post"}</h2>

            <div className="post-composer-grid">
              <div className="post-composer-field">
                <label htmlFor="post-title">Title</label>
                <input
                  id="post-title"
                  type="text"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (formError) setFormError("");
                  }}
                  placeholder="Enter a clear, engaging title..."
                  required
                />
              </div>

              <div className="post-composer-field">
                <label htmlFor="post-tag">Topic</label>
                <select
                  id="post-tag"
                  value={tag}
                  onChange={(event) => {
                    setTag(event.target.value);
                    if (formError) setFormError("");
                  }}
                >
                  {TAG_OPTIONS.map((option) => (
                    <option key={option.label} value={option.label}>
                      {option.label}
                    </option>
                  ))}
                  <option value={OTHER_TAG_VALUE}>{OTHER_TAG_VALUE}</option>
                </select>
              </div>
            </div>

            {tag === OTHER_TAG_VALUE && (
              <div className="post-composer-field post-composer-custom-topic">
                <label htmlFor="post-custom-tag">Custom Topic</label>
                <input
                  id="post-custom-tag"
                  type="text"
                  value={customTag}
                  onChange={(event) => {
                    setCustomTag(event.target.value);
                    if (formError) setFormError("");
                  }}
                  placeholder="Write your topic..."
                  required
                />
              </div>
            )}

            <div className="post-composer-field">
              <label htmlFor="post-content">Content</label>
              <textarea
                id="post-content"
                rows={5}
                value={content}
                onChange={(event) => {
                  setContent(event.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="Share your thoughts, study insights, or campus story..."
                required
              />
            </div>

            <div className="post-composer-field post-link-field">
              <label htmlFor="post-blog-link">Blog Link (optional)</label>
              <input
                id="post-blog-link"
                type="url"
                value={blogLink}
                onChange={(event) => {
                  setBlogLink(event.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="https://example.com/your-blog-post"
              />
            </div>

            <div className="post-composer-field post-attachments-field">
              <label htmlFor="post-attachments">Attachments (PDF, Images, and DOC/DOCX)</label>
              <div
                className={`post-attachment-dropzone${isDraggingFiles ? " dragging" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDraggingFiles(true);
                }}
                onDragLeave={() => setIsDraggingFiles(false)}
                onDrop={handleAttachmentDrop}
                onClick={() => attachmentInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    attachmentInputRef.current?.click();
                  }
                }}
              >
                <AttachmentIcon />
                <span className="post-attachment-prompt">
                  Drag and drop PDF, image, or DOC/DOCX files here, or{" "}
                  <strong>browse</strong>
                </span>
              </div>

              <input
                ref={attachmentInputRef}
                id="post-attachments"
                type="file"
                accept={ATTACHMENT_ACCEPT}
                multiple
                hidden
                onChange={handleAttachmentChange}
              />

              {attachments.length > 0 && (
                <ul className="post-attachment-list" aria-label="Attached files">
                  {attachments.map((file, index) => (
                    <li key={file.id || `${file.name}-${index}`} className="post-attachment-item">
                      <span className="post-attachment-meta">
                        <span className="post-attachment-ext">
                          {file.type || getFileExtension(file.name) || "FILE"}
                        </span>
                        <span className="post-attachment-name">{file.name}</span>
                        <span className="post-attachment-size">({file.size})</span>
                      </span>
                      <button
                        type="button"
                        className="upload-pending-remove"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => handleRemoveAttachment(index)}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {formError && (
              <p className="upload-error" role="alert">
                {formError}
              </p>
            )}

            <div className="post-composer-actions">
              <button type="button" className="post-cancel-btn" onClick={resetComposer}>
                Cancel
              </button>
              {editingPost && canDeletePost(editingPost) && (
                <button
                  type="button"
                  className="delete-post-btn"
                  onClick={() => handleDeletePost(editingPost)}
                >
                  Delete Post
                </button>
              )}
              <button type="submit" className="post-publish-btn">
                {editingPostId ? "Save Changes" : "Publish Post"}
              </button>
            </div>
          </form>
        )}

        {visiblePosts.length === 0 ? (
          !composerOpen && (
            <div className="posts-empty-state">
              <h2>
                {normalizedQuery
                  ? "No matching posts found"
                  : selectedTopic !== "all"
                    ? `No posts in ${selectedTopic} yet`
                    : "No blog posts yet"}
              </h2>
              {normalizedQuery || selectedTopic !== "all" ? (
                <p>Try adjusting your search or topic filter.</p>
              ) : (
                canPublish && (
                  <p>Be the first to share something with your university community.</p>
                )
              )}
            </div>
          )
        ) : (
          <div className="article-grid">
            {visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                isSaved={savedSet.has(post.id)}
                isLiked={likedIds.includes(post.id)}
                onToggleSave={!isVisitor ? handleToggleSave : undefined}
                onToggleLike={handleToggleLike}
                onEdit={canEditPost(post) ? handleStartEdit : undefined}
                onDelete={canDeletePost(post) ? handleDeletePost : undefined}
                onTagClick={setSelectedTopic}
                onReadMore={handleReadMore}
                onOpenComments={(post) => handleReadMore(post, true)}
                allowAttachmentDownload={!isVisitor}
              />
            ))}
          </div>
        )}
      </section>

      <PostReaderModal
        key={activePost?.id || "post-reader"}
        post={activePost}
        focusCommentInput={focusCommentInput}
        currentUserEmail={currentUser?.email || ""}
        currentUserRole={userRole}
        isSaved={activePost ? savedSet.has(activePost.id) : false}
        isLiked={activePost ? likedIds.includes(activePost.id) : false}
        onToggleSave={!isVisitor ? handleToggleSave : undefined}
        onToggleLike={handleToggleLike}
        onAddComment={handleAddComment}
        onEditComment={handleEditComment}
        onDeleteComment={handleDeleteComment}
        onEdit={activePost && canEditPost(activePost) ? handleStartEdit : undefined}
        onClose={() => {
          setActivePost(null);
          setFocusCommentInput(false);
        }}
        allowAttachmentDownload={!isVisitor}
      />
    </main>
  );
}
