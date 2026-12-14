/**
 * RSRlib — Supabase Configuration & Client Initialization
 *
 * Uses your public Publishable Key (protected by PostgreSQL Row Level Security).
 * Never place your `sb_secret_...` or `service_role` key in frontend code.
 */
const SupabaseConfig = {
  enabled: true,
  url: "https://ngblqyvpscjgzaachdkd.supabase.co",
  publishableKey: "sb_publishable_KoOSqyiWiLrzofGtiWPzmQ_hi03bCFW"
};

const SB = (() => {
  let client = null;

  function getClient() {
    if (!SupabaseConfig.enabled) return null;
    if (client) return client;
    if (window.supabase && typeof window.supabase.createClient === "function") {
      client = window.supabase.createClient(SupabaseConfig.url, SupabaseConfig.publishableKey);
      return client;
    }
    return null;
  }

  // Non-persisting client used when Admin/Librarian creates a new member account
  // so the current staff session is not overwritten.
  function createEphemeralClient() {
    if (!window.supabase || typeof window.supabase.createClient !== "function") return null;
    return window.supabase.createClient(SupabaseConfig.url, SupabaseConfig.publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }

  return { getClient, createEphemeralClient };
})();
