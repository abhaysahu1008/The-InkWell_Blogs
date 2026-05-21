"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient, getCurrentUser } from "../lib/supabase";

export default function Navbar() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loading, setLoading] = useState(true);

  const router = useRouter();
  const supabase = createClient();

  const fetchUserRole = async (currentUser) => {
    if (!currentUser) {
      setUser(null);
      setRole(null);
      setLoading(false);
      return;
    }

    setUser(currentUser);

    try {
      const { data, error } = await supabase
        .from("users")
        .select("role")
        .eq("id", currentUser.id)
        .single();

      if (error) {
        console.error("Role fetch error:", error);
        setRole(null);
      } else {
        setRole(data.role);
      }
    } catch (err) {
      console.error("Role fetch exception:", err);
      setRole(null);
    }

    setLoading(false);
  };

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const authUser = await getCurrentUser();

        if (!mounted) return;

        if (!authUser) {
          setUser(null);
          setRole(null);
          setLoading(false);
          return;
        }

        await fetchUserRole(authUser);
      } catch (err) {
        console.error("Navbar auth init error:", err);
        if (mounted) {
          setUser(null);
          setRole(null);
          setLoading(false);
        }
      }
    };

    init();

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;

        if (event === "SIGNED_OUT") {
          setUser(null);
          setRole(null);
          setLoading(false);
          return;
        }

        await fetchUserRole(session?.user || null);
      },
    );

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogout = async () => {
    setLoggingOut(true);
    setMenuOpen(false);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("Logout error:", error);
      } else {
        setUser(null);
        setRole(null);
        router.push("/");
      }
    } catch (err) {
      console.error("Logout exception:", err);
    }

    setLoggingOut(false);
  };

  if (loading) return null;

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link href="/" className="navbar-logo">
          The <span>Inkwell</span>
        </Link>

        <button
          className="hamburger"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <ul className={`navbar-links${menuOpen ? " open" : ""}`}>
          <li>
            <Link href="/" onClick={() => setMenuOpen(false)}>
              Home
            </Link>
          </li>

          {user ? (
            <>
              {(role === "author" || role === "admin") && (
                <li>
                  <Link href="/create" onClick={() => setMenuOpen(false)}>
                    + New Post
                  </Link>
                </li>
              )}

              {role === "admin" && (
                <li>
                  <Link href="/admin" onClick={() => setMenuOpen(false)}>
                    Admin
                  </Link>
                </li>
              )}

              <li>
                <button onClick={handleLogout} disabled={loggingOut}>
                  {loggingOut ? "Signing out..." : "Sign Out"}
                </button>
              </li>
            </>
          ) : (
            <>
              <li>
                <Link href="/login" onClick={() => setMenuOpen(false)}>
                  Sign In
                </Link>
              </li>
              <li>
                <Link
                  href="/register"
                  className="btn-nav-cta"
                  onClick={() => setMenuOpen(false)}
                >
                  Get Started
                </Link>
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}
