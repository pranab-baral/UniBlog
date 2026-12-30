export const POSTS_STORAGE_KEY = "uniblog_posts";
export const SAVED_POST_IDS_KEY = "uniblog_saved_posts";
export const LIKED_POST_IDS_KEY = "uniblog_liked_posts";
export const POSTS_CHANGED_EVENT = "uniblog:posts-changed";

export const POST_STATUSES = ["pending", "approved", "rejected"];

export const POST_STATUS_LABELS = {
  pending: "Pending Review",
  approved: "Approved",
  rejected: "Rejected",
};

export const TAG_OPTIONS = [
  { label: "Technology", className: "tag-technology" },
  { label: "Education", className: "tag-education" },
  { label: "Campus Life", className: "tag-campus-life" },
  { label: "Research", className: "tag-research" },
];

export const OTHER_TAG_VALUE = "Others";

export function getTagClassName(tag) {
  const match = TAG_OPTIONS.find((item) => item.label === tag);
  return match ? match.className : "";
}

export function getExcerpt(text, maxLength = 170) {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}...`;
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

export function loadPosts() {
  const posts = loadJsonArray(POSTS_STORAGE_KEY);
  return posts.map((post) => ({
    ...post,
    status: post.status || "approved",
    authorEmail: post.authorEmail || "",
    likes: Math.max(0, Number(post.likes) || 0),
    comments: Math.max(0, Number(post.comments) || 0),
    commentThreads: Array.isArray(post.commentThreads) ? post.commentThreads : [],
  }));
}

export function savePosts(posts) {
  try {
    const serializablePosts = posts.map((post) => ({
      ...post,
      attachments: (post.attachments || []).map(({ url: _url, ...rest }) => rest),
    }));
    localStorage.setItem(POSTS_STORAGE_KEY, JSON.stringify(serializablePosts));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

export function loadSavedPostIds() {
  return loadJsonArray(SAVED_POST_IDS_KEY);
}

export function saveSavedPostIds(ids) {
  try {
    localStorage.setItem(SAVED_POST_IDS_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

function getLikedPostIdsStorageKey(user) {
  const identity = String(user?.email || "visitor").trim().toLowerCase();
  return `${LIKED_POST_IDS_KEY}:${encodeURIComponent(identity)}`;
}

export function loadLikedPostIds(user) {
  return loadJsonArray(getLikedPostIdsStorageKey(user));
}

export function saveLikedPostIds(user, ids) {
  try {
    localStorage.setItem(getLikedPostIdsStorageKey(user), JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

export function dispatchPostsChanged() {
  window.dispatchEvent(new Event(POSTS_CHANGED_EVENT));
}

export function getPostStatus(post) {
  return post.status || "approved";
}

export function isPostVisibleTo(post, user) {
  const status = getPostStatus(post);
  if (status === "approved") return true;
  if (status === "rejected") return false;
  if (user?.role === "admin" || user?.role === "subadmin") return true;
  return !!user?.email && post.authorEmail === user.email;
}

export function setPostStatus(posts, postId, status) {
  if (!POST_STATUSES.includes(status)) return posts;
  return posts.map((post) => (post.id === postId ? { ...post, status } : post));
}

export function removePost(posts, postId) {
  return posts.filter((post) => post.id !== postId);
}

export function filterPostsByQuery(posts, rawQuery) {
  const normalizedQuery = rawQuery.trim().toLowerCase();
  if (!normalizedQuery) return posts;

  return posts.filter((post) => {
    return (
      post.title.toLowerCase().includes(normalizedQuery) ||
      post.content.toLowerCase().includes(normalizedQuery) ||
      post.tag.toLowerCase().includes(normalizedQuery) ||
      post.author.toLowerCase().includes(normalizedQuery) ||
      (post.blogLink || "").toLowerCase().includes(normalizedQuery) ||
      (post.attachments || []).some((file) =>
        file.name.toLowerCase().includes(normalizedQuery)
      )
    );
  });
}
