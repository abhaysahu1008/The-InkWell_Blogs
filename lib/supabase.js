import { createBrowserClient } from "@supabase/ssr";

let client = null;
let authPromise = null;

export function createClient() {
  if (typeof window === "undefined") return null;

  if (client) return client;

  client = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  return client;
}

// Lock-safe user getter with timeout
export async function getCurrentUser() {
  const supabase = createClient();
  if (!supabase) return null;

  // If there's already an auth check in flight, wait for it
  if (authPromise) {
    return authPromise;
  }

  authPromise = (async () => {
    try {
      // Race against timeout to prevent hanging
      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Auth timeout")), 3000),
      );

      const authCheck = (async () => {
        try {
          const {
            data: { user },
            error,
          } = await supabase.auth.getUser();
          if (user) return user;
        } catch (e) {
          // getUser failed, try getSession
        }

        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          return session?.user || null;
        } catch (e) {
          return null;
        }
      })();

      const result = await Promise.race([authCheck, timeout]);
      return result;
    } catch (err) {
      console.error("Auth check failed:", err.message);
      return null;
    } finally {
      // Clear the promise so future calls can retry
      setTimeout(() => {
        authPromise = null;
      }, 100);
    }
  })();

  return authPromise;
}
