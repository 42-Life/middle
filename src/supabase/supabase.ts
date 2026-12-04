import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_MIDDLE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_MIDDLE_SUPABASE_KEY;
//
// if (!supabaseUrl || !supabaseAnonKey) {
//     throw new Error("Supabase environment variables are missing.");
// }

// export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const supabase: SupabaseClient | null =
    supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

if (!supabase) {
    console.warn(
        "Supabase not configured. Environment variables are missing."
    );
}