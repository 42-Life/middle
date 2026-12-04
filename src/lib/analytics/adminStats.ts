import type { Session } from "@supabase/supabase-js";
import {supabase} from "../../supabase/supabase.ts";

// ---------- Types (these mirror the JSON the SQL functions return) ----------

export interface AnalyticsSummary {
    total_visitors: number;
    /** Visitor-days divided by calendar days from first to last day with data. */
    avg_daily_visitors: number | null;
    first_day: string | null; // "YYYY-MM-DD"
    last_day: string | null;
    total_completions: number;
    unique_completers: number;
    /** 0 to 1: completions / visitor-days. */
    completion_rate: number | null;
    avg_guesses: number | null;
}

export interface DailyStat {
    day: string; // "YYYY-MM-DD"
    visitors: number;
    completions: number;
    /** 0 to 1; null on days with no visitors. */
    completion_rate: number | null;
    /** null on days with no completions. */
    avg_guesses: number | null;
}

// ---------- Admin sign-in ----------

function requireClient() {
    if (!supabase) throw new Error("Supabase is not configured.");
    return supabase;
}

export async function signInAdmin(email: string, password: string): Promise<void> {
    const { error } = await requireClient().auth.signInWithPassword({ email, password });
    if (error) throw error;
}

export async function signOutAdmin(): Promise<void> {
    const { error } = await requireClient().auth.signOut();
    if (error) throw error;
}

export async function getAdminSession(): Promise<Session | null> {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session;
}

// ---------- Stats (the database refuses these unless you are an admin) ----------

export async function fetchSummary(): Promise<AnalyticsSummary> {
    const { data, error } = await requireClient().rpc("admin_summary");
    if (error) throw error;
    return data as AnalyticsSummary;
}

export async function fetchDailyStats(): Promise<DailyStat[]> {
    const { data, error } = await requireClient().rpc("admin_daily_stats");
    if (error) throw error;
    return data as DailyStat[];
}