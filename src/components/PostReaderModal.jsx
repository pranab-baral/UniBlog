import { useEffect, useRef, useState } from "react";
import { getTagClassName } from "../utils/postStorage.js";
import { triggerUrlDownload } from "../utils/fileHelpers.js";
import { BookmarkIcon, HeartIcon, LinkIcon, TrashIcon } from "./PostCard.jsx";

function getReadingTime(content) {
  const words = String(content || "").trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
}

function getRelativeTime(value) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "";

  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (elapsedSeconds < 60) return "just now";
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)}m ago`;
  if (elapsedSeconds < 86400) return `${Math.floor(elapsedSeconds / 3600)}h ago`;
  if (elapsedSeconds < 2592000) return `${Math.floor(elapsedSeconds / 86400)}d ago`;
  if (elapsedSeconds < 31536000) return `${Math.floor(elapsedSeconds / 2592000)}mo ago`;
  return `${Math.floor(elapsedSeconds / 31536000)}y ago`;
}

export default function PostReaderModal({
  post,
  isSaved = false,
  isLiked = false,
  focusCommentInput = false,
  currentUserEmail = "",
  currentUserRole = "",
  onToggleSave,
  onToggleLike,
  onAddComment,
  onEditComment,
  onDeleteComment,
  onEdit,
  onDelete,
  onApprove,
  onReject,
  onClose,
  allowAttachmentDownload = true,
}) {
  const [commentDraft, setCommentDraft] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [editDraft, setEditDraft] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [collapsedCommentIds, setCollapsedCommentIds] = useState(() => new Set());
  const commentInputRef = useRef(null);
  const postId = post?.id;

  useEffect(() => {
    if (!post) return;
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [post, onClose]);

  useEffect(() => {
    if (postId && focusCommentInput) {
      commentInputRef.current?.focus();
    }
  }, [postId, focusCommentInput]);

  if (!post) return null;

  const commentThreads = Array.isArray(post.commentThreads) ? post.commentThreads : [];

  function submitComment(event, parentId = null) {
    event.preventDefault();
    const content = (parentId ? replyDraft : commentDraft).trim();
    if (!content) return;

    onAddComment(post.id, content, parentId);
    if (parentId) {
      setReplyDraft("");
      setReplyingTo(null);
    } else {
      setCommentDraft("");
    }
  }

  function renderComment(comment, depth = 0) {
    const replies = commentThreads.filter((item) => item.parentId === comment.id);
    const replying = replyingTo === comment.id;
    const editing = editingCommentId === comment.id;
    const collapsed = collapsedCommentIds.has(comment.id);
    const isCommentAuthor =
      currentUserEmail && comment.authorEmail === currentUserEmail && !comment.deleted;
    const isPostOwner =
      currentUserEmail && post.authorEmail && post.authorEmail === currentUserEmail;
    const canEditComment = isCommentAuthor;
    const canDeleteComment =
      !comment.deleted && (isCommentAuthor || isPostOwner || currentUserRole === "admin");
    const isPostAuthor =
      comment.authorEmail &&
      post.authorEmail &&
      comment.authorEmail.toLowerCase() === post.authorEmail.toLowerCase();

    return (
      <li className={`post-comment-item${depth ? " nested" : ""}`} key={comment.id}>
        {replies.length > 0 && (
          <button
            type="button"
            className="post-comment-collapse"
            aria-label={`${collapsed ? "Expand" : "Collapse"} ${replies.length} replies`}
            aria-expanded={!collapsed}
            onClick={() =>
              setCollapsedCommentIds((prev) => {
                const next = new Set(prev);
                if (next.has(comment.id)) next.delete(comment.id);
                else next.add(comment.id);
                return next;
              })
            }
          >
            {collapsed ? "+" : "−"}
          </button>
        )}
        <article className="post-comment">
          <div className="post-comment-meta">
            <span className="post-comment-avatar" aria-hidden="true">
              {(comment.author || "U").trim().charAt(0).toUpperCase()}
            </span>
            <span className="post-comment-author">{comment.author || "User"}</span>
            {isPostAuthor && <span className="post-comment-op">Author</span>}
            <time dateTime={comment.createdAt}>{getRelativeTime(comment.createdAt)}</time>
            {comment.editedAt && <span className="post-comment-edited">edited</span>}
          </div>
          {editing ? (
            <form
              className="post-comment-edit-form"
              onSubmit={(event) => {
                event.preventDefault();
                const content = editDraft.trim();
                if (!content) return;
                onEditComment(post.id, comment.id, content);
                setEditingCommentId(null);
                setEditDraft("");
              }}
            >
              <textarea
                aria-label="Edit comment"
                rows={3}
                value={editDraft}
                onChange={(event) => setEditDraft(event.target.value)}
                required
              />
              <div className="post-comment-form-actions">
                <button type="submit" disabled={!editDraft.trim()}>
                  Save changes
                </button>
                <button
                  type="button"
                  className="post-comment-cancel-reply"
                  onClick={() => {
                    setEditingCommentId(null);
                    setEditDraft("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <p>{comment.content}</p>
          )}
          {!comment.deleted && (
            <div className="post-comment-actions">
              {onAddComment && !replying && !editing && (
                <button
                  type="button"
                  className="post-comment-reply"
                  onClick={() => {
                    setReplyingTo(comment.id);
                    setReplyDraft("");
                  }}
                >
                  Reply
                </button>
              )}
              {canEditComment && !editing && onEditComment && (
                <button
                  type="button"
                  className="post-comment-reply"
                  onClick={() => {
                    setEditingCommentId(comment.id);
                    setEditDraft(comment.content);
                    setReplyingTo(null);
                    setReplyDraft("");
                  }}
                >
                  Edit
                </button>
              )}
              {canDeleteComment && !editing && onDeleteComment && (
                <button
                  type="button"
                  className="post-comment-reply post-comment-delete"
                  onClick={() => {
                    if (confirm("Delete this comment?")) {
                      onDeleteComment(post.id, comment.id);
                    }
                  }}
                >
                  Delete
                </button>
              )}
              {replies.length > 0 && (
                <span className="post-comment-reply-count">
                  {replies.length} {replies.length === 1 ? "reply" : "replies"}
                </span>
              )}
            </div>
          )}
          {replying && (
            <form
              className="post-comment-form post-comment-reply-form"
              onSubmit={(event) => submitComment(event, comment.id)}
            >
              <label className="visually-hidden" htmlFor={`reply-${comment.id}`}>
                Reply to {comment.author || "comment"}
              </label>
              <textarea
                id={`reply-${comment.id}`}
                rows={2}
                value={replyDraft}
                onChange={(event) => setReplyDraft(event.target.value)}
                placeholder="Write a reply..."
                required
              />
              <div className="post-comment-form-actions">
                <button type="submit" disabled={!replyDraft.trim()}>
                  Reply
                </button>
                <button
                  type="button"
                  className="post-comment-cancel-reply"
                  onClick={() => {
                    setReplyingTo(null);
                    setReplyDraft("");
                  }}
                >
                  Cancel reply
                </button>
              </div>
            </form>
          )}
        </article>
        {replies.length > 0 && !collapsed && (
          <ul className="post-comment-replies">
            {replies.map((reply) => renderComment(reply, depth + 1))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <div className="post-modal-backdrop" role="presentation" onClick={onClose}>
      <article
        className="post-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-post-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="post-modal-header">
          <span className={`tag post-modal-tag ${getTagClassName(post.tag)}`}>{post.tag}</span>
          <div className="post-modal-header-actions">
            {onToggleLike && (
              <button
                type="button"
                className={`like-post-btn${isLiked ? " liked" : ""}`}
                aria-pressed={isLiked}
                onClick={() => onToggleLike(post.id)}
              >
                <HeartIcon filled={isLiked} />
                <span>{post.likes || 0}</span>
              </button>
            )}
            {onToggleSave && (
              <button
                type="button"
                className={`save-post-btn${isSaved ? " saved" : ""}`}
                aria-pressed={isSaved}
                onClick={() => onToggleSave(post.id)}
              >
                <BookmarkIcon filled={isSaved} />
                <span>{isSaved ? "Saved" : "Save"}</span>
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                className="post-modal-edit-btn"
                onClick={() => onEdit(post)}
              >
                Edit
              </button>
            )}
            {onReject && (
              <button
                type="button"
                className="post-modal-reject-btn"
                onClick={() => onReject(post)}
              >
                Reject
              </button>
            )}
            {onApprove && (
              <button
                type="button"
                className="post-modal-approve-btn"
                onClick={() => onApprove(post)}
              >
                Approve
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                className="delete-post-btn"
                onClick={() => onDelete(post)}
              >
                <TrashIcon />
                Delete
              </button>
            )}
            <button
              type="button"
              className="post-modal-close"
              aria-label="Close article"
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </div>
        <h2 id="modal-post-title">{post.title}</h2>
        <p className="post-modal-meta">
          By {post.author} • {post.date} • {getReadingTime(post.content)}
        </p>
        <p className="post-modal-body">{post.content}</p>
        {post.blogLink && (
          <div className="post-modal-link-box">
            <h3>Blog Link</h3>
            <a
              className="post-modal-link"
              href={post.blogLink}
              target="_blank"
              rel="noopener noreferrer"
            >
              <LinkIcon />
              <span>{post.blogLink}</span>
            </a>
          </div>
        )}
        {post.attachments?.length > 0 && (
          <div className="post-modal-attachments">
            <h3>Attached Files</h3>
            <ul className="post-attachment-list">
              {post.attachments.map((file) => (
                <li key={file.id} className="post-attachment-item">
                  <span className="post-attachment-meta">
                    <span className="post-attachment-ext">{file.type}</span>
                    <span className="post-attachment-name">{file.name}</span>
                    <span className="post-attachment-size">({file.size})</span>
                  </span>
                  {file.url && allowAttachmentDownload && (
                    <button
                      type="button"
                      className="post-modal-download-btn"
                      onClick={() => triggerUrlDownload(file.url, file.name)}
                    >
                      Download
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <section className="post-comments-section" aria-label="Comments">
          <h3>Comments ({post.comments || 0})</h3>
          {commentThreads.length > 0 ? (
            <ul className="post-comment-list">
              {commentThreads
                .filter((comment) => !comment.parentId)
                .map((comment) => renderComment(comment))}
            </ul>
          ) : (
            <p className="post-comments-empty">No comments yet.</p>
          )}
          {onAddComment && (
            <form className="post-comment-form" onSubmit={(event) => submitComment(event)}>
              <label htmlFor="post-comment-input">Add a comment</label>
              <textarea
                ref={commentInputRef}
                id="post-comment-input"
                rows={3}
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value)}
                placeholder="Share your thoughts..."
                required
              />
              <button type="submit" disabled={!commentDraft.trim()}>
                Comment
              </button>
            </form>
          )}
        </section>
      </article>
    </div>
  );
}
