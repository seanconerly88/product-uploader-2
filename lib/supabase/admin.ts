// lib/supabase/admin.ts - Server-side only
import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types/supabase";

let _adminClient: ReturnType<typeof createClient<Database>> | null = null;

// Admin client - only use server-side!
export function getAdminClient() {
  if (!_adminClient) {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      throw new Error('❌ Missing NEXT_PUBLIC_SUPABASE_URL environment variable');
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('❌ Missing SUPABASE_SERVICE_ROLE_KEY environment variable - check your .env file');
    }

    _adminClient = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
  }

  return _adminClient;
}
