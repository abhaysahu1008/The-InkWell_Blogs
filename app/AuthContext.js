"use client";
import { createContext, useContext, useState, useEffect } from "react";
import { createClient } from "../lib/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const {
          data: { user: authUser },
          error,
        } = await supabase.auth.getUser();

        if (!mounted) return;

        if (error || !authUser) {
          setUser(null);
          setRole(null);
          setLoading(false);
          return;
        }

        const { data } = await supabase
          .from("users")
          .select("role, id, name")
          .eq("id", authUser.id)
          .single();

        if (mounted) {
          setUser({ ...authUser, ...data });
          setRole(data?.role);
          setLoading(false);
        }
      } catch (err) {
        console.error("Auth init error:", err);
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
          return;
        }

        if (session?.user) {
          const { data } = await supabase
            .from("users")
            .select("role, id, name")
            .eq("id", session.user.id)
            .single();

          if (mounted) {
            setUser({ ...session.user, ...data });
            setRole(data?.role);
          }
        } else {
          setUser(null);
          setRole(null);
        }
      },
    );

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [supabase]);

  return (
    <AuthContext.Provider value={{ user, role, loading, setUser, setRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
