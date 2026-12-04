import {supabase} from "../../supabase/supabase.ts";
import { getVisitorId } from "./visitorId";

/**
 * Formats a Date as "YYYY-MM-DD" using the visitor's LOCAL calendar day.
 * (toISOString() would use UTC, which gives the wrong day in the evening in
 * the US.) Use this to turn a puzzle's Date into the string the tracking
 * functions expect.
 */
export function formatLocalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

/** Honour browser privacy signals: skip tracking if the visitor asked us not to. */
function trackingAllowed(): boolean {
    if (!supabase) return false;
    if (import.meta.env.DEV) return false; // don't count dev mode use as visits

    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.globalPrivacyControl === true) return false;
    if (navigator.doNotTrack === "1") return false;
    return true;
}

// Shared across calls so a visit that is still being sent isn't sent twice
// (React StrictMode runs effects twice in development).
const visitsInFlight = new Map<string, Promise<void>>();

/**
 * Records that this visitor loaded the puzzle for `puzzleDate` ("YYYY-MM-DD").
 * Safe to call as often as you like: the database keeps one row per visitor
 * per day. Never throws.
 */
export function trackVisit(puzzleDate: string): Promise<void> {
    const cached = visitsInFlight.get(puzzleDate);
    if (cached) return cached;

    const promise = sendVisit(puzzleDate);
    visitsInFlight.set(puzzleDate, promise);
    return promise;
}

async function sendVisit(puzzleDate: string): Promise<void> {
    const visitorId = getVisitorId();
    if (!supabase || !visitorId || !trackingAllowed()) return;

    // Within one browser session, don't bother the server again once it has succeeded.
    const sessionKey = `middle:visit-sent:${puzzleDate}`;
    try {
        if (sessionStorage.getItem(sessionKey)) return;
    } catch {
        /* sessionStorage unavailable: just send */
    }

    try {
        // ignoreDuplicates => "INSERT ... ON CONFLICT DO NOTHING"
        const { error } = await supabase
            .from("daily_visits")
            .upsert(
                { visitor_id: visitorId, visit_date: puzzleDate },
                { onConflict: "visitor_id,visit_date", ignoreDuplicates: true },
            );
        if (error) throw error;

        try {
            sessionStorage.setItem(sessionKey, "1");
        } catch {
            /* ignore */
        }
    } catch (error) {
        visitsInFlight.delete(puzzleDate); // allow a retry later
        console.debug("analytics: visit not recorded", error);
    }
}

/**
 * Records that this visitor solved the puzzle for `puzzleDate` in `guesses`
 * moves. Only the first completion per visitor per day counts. Never throws.
 */
export async function trackCompletion(
    puzzleDate: string,
    puzzleId: string,
    guesses: number,
): Promise<void> {
    const visitorId = getVisitorId();
    if (!supabase || !visitorId || !trackingAllowed()) return;

    // Make sure the visit row exists first: completion rates are measured
    // against visitors, so a completion without a visit wouldn't be counted.
    await trackVisit(puzzleDate);

    try {
        const { error } = await supabase
            .from("puzzle_completions")
            .upsert(
                {
                    visitor_id: visitorId,
                    puzzle_date: puzzleDate,
                    puzzle_id: puzzleId,
                    guesses,
                },
                { onConflict: "visitor_id,puzzle_date", ignoreDuplicates: true },
            );
        if (error) throw error;
    } catch (error) {
        console.debug("analytics: completion not recorded", error);
    }
}