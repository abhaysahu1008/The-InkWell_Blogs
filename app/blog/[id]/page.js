"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "../../../components/Navbar";
import { createClient, getCurrentUser } from "../../../lib/supabase";

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getInitials(name) {
  return (
    name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?"
  );
}

function formatText(text) {
  if (!text) return null;

  // Split into sentences, then group into paragraphs of 3-4 sentences
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const paragraphs = [];

  for (let i = 0; i < sentences.length; i += 3) {
    paragraphs.push(
      sentences
        .slice(i, i + 3)
        .join(" ")
        .trim(),
    );
  }

  return paragraphs.map((para, i) => (
    <p key={i} className="post-paragraph">
      {para}
    </p>
  ));
}

export default function BlogPostPage({ params }) {
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [postId, setPostId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const resolvedParams = await params;
        if (cancelled) return;
        setPostId(resolvedParams.id);

        // Fetch post first (always needed)
        await fetchPost(resolvedParams.id);
        if (cancelled) return;

        // Fetch user with timeout - DON'T block rendering
        fetchUserAsync();
      } catch (err) {
        console.error("[BlogPost] Init error:", err);
        if (!cancelled) {
          setErrorMsg(err.message);
          setLoading(false);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPost = async (id) => {
    try {
      const res = await fetch(`/api/posts/${id}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      if (!data.post) throw new Error("Post not found");

      setPost(data.post);
      setComments(data.post?.comments || []);
    } catch (err) {
      console.error("fetchPost error:", err);
      setErrorMsg(err.message);
    } finally {
      setLoading(false); // ALWAYS stop loading, even if user fetch hangs
    }
  };

  // Non-blocking user fetch
  const fetchUserAsync = async () => {
    try {
      const authUser = await getCurrentUser();
      if (!authUser) {
        setUser(null);
        setUserRole(null);
        return;
      }

      const { data, error } = await supabase
        .from("users")
        .select("role, id, name")
        .eq("id", authUser.id)
        .single();

      if (error) {
        console.error("Role fetch error:", error);
        setUser(authUser);
        setUserRole(null);
      } else {
        setUser({ ...authUser, ...data });
        setUserRole(data?.role);
      }
    } catch (err) {
      console.error("fetchUserAsync error:", err);
      setUser(null);
      setUserRole(null);
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!user) {
      router.push("/login");
      return;
    }
    setCommentLoading(true);
    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        post_id: post.id,
        user_id: user.id,
        comment_text: commentText,
      }),
    });
    if (res.ok) {
      const { comment } = await res.json();
      setComments((prev) => [comment, ...prev]);
      setCommentText("");
    }
    setCommentLoading(false);
  };

  const handleDeletePost = async () => {
    if (!confirm("Delete this post permanently?")) return;
    setDeleteLoading(true);
    const res = await fetch(`/api/posts/${post.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: user.id, user_role: userRole }),
    });
    if (res.ok) {
      router.push("/");
    } else {
      alert("Failed to delete post");
      setDeleteLoading(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!confirm("Delete this comment?")) return;
    await fetch("/api/comments", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comment_id: commentId, user_role: userRole }),
    });
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  const canEdit =
    user &&
    post &&
    (userRole === "admin" ||
      (userRole === "author" && post.users?.id === user.id));

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="loading-center">
          <div className="loading-spinner"></div>
          <p>Loading post...</p>
        </div>
      </>
    );
  }

  if (errorMsg) {
    return (
      <>
        <Navbar />
        <div className="empty-state">
          <h3>Error</h3>
          <p style={{ color: "var(--error)", marginTop: "1rem" }}>{errorMsg}</p>
          <Link href="/" className="btn btn-primary mt-2">
            Back to Home
          </Link>
        </div>
      </>
    );
  }

  if (!post) {
    return (
      <>
        <Navbar />
        <div className="empty-state">
          <h3>Post not found</h3>
          <Link href="/" className="btn btn-primary mt-2">
            Back to Home
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />

      {post.image_url && (
        <img
          src={post.image_url}
          alt={post.title}
          className="post-hero-image"
        />
      )}

      <main className="container-narrow">
        <article className="post-content">
          <h1 className="post-title">{post.title}</h1>

          <div className="post-meta-bar">
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}
            >
              <div
                className="avatar-sm"
                style={{ width: 34, height: 34, fontSize: "0.8rem" }}
              >
                {getInitials(post.users?.name)}
              </div>
              <div>
                <div className="author-name">
                  {post.users?.name || "Anonymous"}
                </div>
                <div className="date">{formatDate(post.created_at)}</div>
              </div>
            </div>
            {canEdit && (
              <div
                style={{ marginLeft: "auto", display: "flex", gap: "0.5rem" }}
              >
                <Link
                  href={`/edit/${post.id}`}
                  className="btn btn-outline btn-sm"
                >
                  Edit
                </Link>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={handleDeletePost}
                  disabled={deleteLoading}
                >
                  {deleteLoading ? "..." : "Delete"}
                </button>
              </div>
            )}
          </div>

          <div className="ai-summary-text">{formatText(post.summary)}</div>

          <div className="post-body">{formatText(post.body)}</div>
        </article>

        <section className="comments-section">
          <h2 style={{ marginBottom: "1.5rem", fontSize: "1.4rem" }}>
            Comments ({comments.length})
          </h2>

          {user ? (
            <form onSubmit={handleComment} style={{ marginBottom: "2rem" }}>
              <div className="form-group">
                <label className="form-label">Leave a comment</label>
                <textarea
                  className="form-textarea"
                  placeholder="Share your thoughts..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  style={{ minHeight: "100px" }}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={commentLoading}
              >
                {commentLoading ? "Posting..." : "Post Comment"}
              </button>
            </form>
          ) : (
            <div
              style={{
                marginBottom: "2rem",
                padding: "1rem",
                background: "var(--paper)",
                border: "1px solid var(--border)",
                borderRadius: "3px",
                fontSize: "0.9rem",
                color: "var(--muted)",
              }}
            >
              <Link
                href="/login"
                style={{ color: "var(--accent)", fontWeight: 500 }}
              >
                Sign in
              </Link>{" "}
              to leave a comment.
            </div>
          )}

          {comments.length === 0 ? (
            <div className="empty-state" style={{ padding: "2rem" }}>
              <p>No comments yet. Be the first!</p>
            </div>
          ) : (
            comments.map((comment) => (
              <div className="comment-card" key={comment.id}>
                <div className="commenter">
                  <div className="avatar-sm">
                    {getInitials(comment.users?.name)}
                  </div>
                  <span className="commenter-name">{comment.users?.name}</span>
                  <span className="comment-date">
                    {comment.created_at ? formatDate(comment.created_at) : ""}
                  </span>
                  {userRole === "admin" && (
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{
                        marginLeft: "auto",
                        color: "var(--error)",
                        fontSize: "0.75rem",
                      }}
                      onClick={() => handleDeleteComment(comment.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <p className="comment-text">{comment.comment_text}</p>
              </div>
            ))
          )}
        </section>
      </main>

      <footer className="footer">
        <p>
          The <span>Inkwell</span> · Built for Hivon Automations
        </p>
      </footer>
    </>
  );
}
