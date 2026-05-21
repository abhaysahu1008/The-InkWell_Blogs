// test-supabase.js
fetch("https://ydkxucekjglhgocouivg.supabase.co/rest/v1/")
  .then((r) => console.log("Status:", r.status))
  .catch((e) => console.error("Failed:", e.message));
