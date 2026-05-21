"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../../../components/Navbar";
import { useAuth } from "../../AuthContext";
import { createClient } from "../../../lib/supabase";

export default function EditPostPage({ params }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [postId, setPostId] = useState(null);

  const router = useRouter();
  const { user, role: userRole, loading: authLoading } = useAuth();
  const supabase = createClient();

  useEffect(() => {
    // Wait for auth to initialize first
    if (authLoading) return;

    // If no user after auth loads, redirect to login
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }

    // If user is viewer, redirect home
    if (userRole === "viewer") {
      router.push("/");
      return;
    }

    const init = async () => {
      try {
        const resolvedParams = await params;
        const id = resolvedParams.id;
        setPostId(id);

        // Fetch post
        const res = await fetch(`/api/posts/${id}`);
        if (!res.ok) {
          router.push("/");
          return;
        }

        const { post } = await res.json();

        // Check edit permission
        if (userRole !== "admin" && post.users?.id !== user.id) {
          router.push("/");
          return;
        }

        setTitle(post.title);
        setBody(post.body);
        setImageUrl(post.image_url || "");
        setLoading(false);
      } catch (err) {
        console.error("Edit init error:", err);
        router.push("/");
      }
    };

    init();
  }, [authLoading, user, userRole, params, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      const res = await fetch(`/api/posts/${postId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          image_url: imageUrl,
          user_id: user.id,
          user_role: userRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update post");
      }

      router.push(`/blog/${postId}`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  // Show loading while auth or post data loads
  if (authLoading || loading) {
    return (
      <>
        <Navbar />
        <div className="loading-center">
          <div className="loading-spinner"></div>
        </div>
      </>
    );
  }

  // If no user and auth is done, we should have redirected already
  // but just in case:
  if (!user) return null;

  return (
    <>
      <Navbar />
      <div className="page-header">
        <div className="container">
          <h1>Edit Post</h1>
          <p>Make your changes below and save.</p>
        </div>
      </div>

      <main
        className="container-narrow"
        style={{ padding: "2.5rem 1.5rem 4rem" }}
      >
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Post Title *</label>
            <input
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Featured Image URL</label>
            <input
              type="url"
              className="form-input"
              placeholder="https://example.com/image.jpg"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            {imageUrl && (
              <img
                src={imageUrl}
                alt="Preview"
                style={{
                  marginTop: "0.75rem",
                  width: "100%",
                  maxHeight: "200px",
                  objectFit: "cover",
                  borderRadius: "3px",
                  border: "1px solid var(--border)",
                }}
                onError={(e) => (e.target.style.display = "none")}
              />
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Post Content *</label>
            <textarea
              className="form-textarea"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              style={{ minHeight: "320px" }}
              required
            />
          </div>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => router.back()}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>
      </main>

      <footer className="footer">
        <p>
          The <span>Inkwell</span> · Built for Hivon Automations
        </p>
      </footer>
    </>
  );
}
