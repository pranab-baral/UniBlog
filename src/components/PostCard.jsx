import {
  getExcerpt,
  getPostStatus,
  getTagClassName,
  POST_STATUS_LABELS,
} from "../utils/postStorage.js";
import { triggerUrlDownload } from "../utils/fileHelpers.js";

function AuthorIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8.5" r="3.2" />
      <path d="M5.8 19c.7-3.4 3-5.2 6.2-5.2s5.5 1.8 6.2 5.2" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-8 8H7l-4 3v-7a8 8 0 1 1 18-4Z" />
    </svg>
  );
}

export function BookmarkIcon({ filled = false }) {
  return (
    <svg
      className="post-bookmark-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={filled ? "currentColor" : "none"}
    >
      <path d="M6 4h12a1 1 0 0 1 1 1v15l-7-4-7 4V5a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

export function HeartIcon({ filled = false }) {
  return (
    <svg className="post-like-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M20.8 8.7c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z"
        fill={filled ? "currentColor" : "none"}
      />
    </svg>
  );
}

export function AttachmentIcon() {
  return (
    <svg className="post-attachment-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m21.4 11.1-8.8 8.8a5 5 0 0 1-7.1-7.1l9.2-9.2a3.5 3.5 0 0 1 5 5l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.1-8.1" />
    </svg>
  );
}

export function LinkIcon() {
  return (
    <svg className="post-link-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg className="post-trash-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

function getReadingTime(content) {
  const words = String(content || "").trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
}

export default function PostCard({
  post,
  isSaved = false,
  isLiked = false,
  onToggleSave,
  onToggleLike,
  onReadMore,
  onOpenComments,
  onEdit,
  onDelete,
  onTagClick,
  allowAttachmentDownload = true,
}) {
  return (
    <article className="article-card">
      <h2>{post.title}</h2>
      <div className="article-meta">
        <span className="author">
          <AuthorIcon />
          {post.author}
        </span>
        {onTagClick ? (
          <button
            type="button"
            className={`tag tag-btn ${getTagClassName(post.tag)}`}
            onClick={() => onTagClick(post.tag)}
            title={`Filter by ${post.tag}`}
          >
            {post.tag}
          </button>
        ) : (
          <span className={`tag ${getTagClassName(post.tag)}`}>{post.tag}</span>
        )}
        {getPostStatus(post) !== "approved" && (
          <span className={`post-status-badge ${getPostStatus(post)}`}>
            {POST_STATUS_LABELS[getPostStatus(post)]}
          </span>
        )}
      </div>
      <p className="excerpt">{getExcerpt(post.content)}</p>
      {post.blogLink && (
        <a
          className="post-card-link"
          href={post.blogLink}
          target="_blank"
          rel="noopener noreferrer"
        >
          <LinkIcon />
          <span>{post.blogLink}</span>
        </a>
      )}
      {post.attachments?.length > 0 && (
        <div className="post-card-attachments" aria-label="Post attachments">
          {post.attachments.map((file) =>
            file.url && allowAttachmentDownload ? (
              <button
                key={file.id}
                type="button"
                className="post-card-file-pill clickable"
                onClick={() => triggerUrlDownload(file.url, file.name)}
                title={`Download ${file.name}`}
              >
                <AttachmentIcon />
                <span className="post-card-file-name">{file.name}</span>
                <span className="post-card-file-size">{file.size}</span>
              </button>
            ) : (
              <span key={file.id} className="post-card-file-pill">
                <AttachmentIcon />
                <span className="post-card-file-name">{file.name}</span>
                <span className="post-card-file-size">{file.size}</span>
              </span>
            )
          )}
        </div>
      )}
      <div className="article-footer">
        <span>
          {post.date} • {getReadingTime(post.content)}
        </span>
        <div className="article-footer-actions">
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
            <button type="button" className="edit-post-btn" onClick={() => onEdit(post)}>
              Edit
            </button>
          )}
          {onDelete && (
            <button type="button" className="delete-post-btn" onClick={() => onDelete(post)}>
              <TrashIcon />
              Delete
            </button>
          )}
          <button type="button" className="read-more-btn" onClick={() => onReadMore(post)}>
            Read more →
          </button>
        </div>
      </div>
      <button
        type="button"
        className="comment-count"
        onClick={() => onOpenComments?.(post)}
        aria-label={`Add a comment. ${post.comments || 0} comments`}
      >
        <CommentIcon />
        <span>{post.comments || 0} comments</span>
      </button>
    </article>
  );
}
