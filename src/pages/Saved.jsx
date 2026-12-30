import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import PostCard from "../components/PostCard.jsx";
import PostReaderModal from "../components/PostReaderModal.jsx";
import { trackActivity } from "../analytics/activityLog.ts";
import { getCurrentUser } from "../utils/authStorage.js";
import {
  POSTS_CHANGED_EVENT,
  filterPostsByQuery,
  loadLikedPostIds,
  loadPosts,
  loadSavedPostIds,
  saveLikedPostIds,
  savePosts,
  saveSavedPostIds,
} from "../utils/postStorage.js";

export default function Saved() {
  const currentUser = getCurrentUser();
  const isVisitor = (currentUser?.role || "visitor") === "visitor";
  const [searchQuery, setSearchQuery] = useState("");
  const [posts, setPosts] = useState(loadPosts);
  const [savedIds, setSavedIds] = useState(loadSavedPostIds);
  const [likedIds, setLikedIds] = useState(() => loadLikedPostIds(currentUser));
  const [activePost, setActivePost] = useState(null);
  const [focusCommentInput, setFocusCommentInput] = useState(false);

  function handleReadMore(post, focusComments = false) {
    trackActivity("view", post.id);
    setFocusCommentInput(focusComments);
    setActivePost(post);
  }

  useEffect(() => {
    saveSavedPostIds(savedIds);
  }, [savedIds]);

  useEffect(() => {
    saveLikedPostIds(currentUser, likedIds);
  }, [currentUser, likedIds]);

  useEffect(() => {
    savePosts(posts);
  }, [posts]);

  useEffect(() => {
    function handlePostsChanged() {
      setPosts(loadPosts());
    }
    window.addEventListener(POSTS_CHANGED_EVENT, handlePostsChanged);
    return () => window.removeEventListener(POSTS_CHANGED_EVENT, handlePostsChanged);
  }, []);

  function handleToggleSave(postId) {
    setSavedIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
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
      author: currentUser?.fullName?.trim() || "Visitor",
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

  const savedSet = new Set(savedIds);
  const savedPosts = posts.filter((post) => savedSet.has(post.id));
  const visiblePosts = filterPostsByQuery(savedPosts, searchQuery);
  const hasSearchQuery = searchQuery.trim().length > 0;

  return (
    <main className="home-page">
      <SiteHeader searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <section className="home-content">
        {isVisitor ? (
          <div className="posts-empty-state">
            <h2>Sign in Required for Saved Posts</h2>
            <p>
              Visitors can only view blog posts on Home. Sign in with a Student, Teacher, or Admin
              email to save posts.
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
            <div className="saved-header">
              <h1>Saved Posts</h1>
              <p>Blog posts you saved to read later.</p>
            </div>

            {visiblePosts.length === 0 ? (
              <div className="posts-empty-state">
                <h2>{hasSearchQuery ? "No matching saved posts" : "No saved posts yet"}</h2>
                <p>
                  {hasSearchQuery
                    ? "Try searching with a different keyword or topic."
                    : "Click Save on any blog post in Home to read it here later."}
                </p>
              </div>
            ) : (
              <div className="article-grid">
                {visiblePosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    isSaved={savedSet.has(post.id)}
                    isLiked={likedIds.includes(post.id)}
                    onToggleSave={handleToggleSave}
                    onToggleLike={handleToggleLike}
                    onReadMore={handleReadMore}
                    onOpenComments={(post) => handleReadMore(post, true)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <PostReaderModal
        key={activePost?.id || "post-reader"}
        post={activePost}
        focusCommentInput={focusCommentInput}
        currentUserEmail={currentUser?.email || ""}
        currentUserRole={currentUser?.role || "visitor"}
        isSaved={activePost ? savedSet.has(activePost.id) : false}
        isLiked={activePost ? likedIds.includes(activePost.id) : false}
        onToggleSave={handleToggleSave}
        onToggleLike={handleToggleLike}
        onAddComment={handleAddComment}
        onEditComment={handleEditComment}
        onDeleteComment={handleDeleteComment}
        onClose={() => {
          setActivePost(null);
          setFocusCommentInput(false);
        }}
      />
    </main>
  );
}
