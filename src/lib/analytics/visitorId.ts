// A random, anonymous ID that lives in this browser's localStorage. It is not
// derived from anything about the person (no IP, no fingerprinting), and
// clearing site data makes them a "new" visitor.

const STORAGE_KEY = "middle:visitor-id";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Returns this browser's visitor ID, creating one on first use.
 * Returns null if the browser blocks storage (e.g. some private modes). In that
 * case we skip tracking altogether rather than invent a fresh ID on every page
 * load, which would inflate the visitor count.
 */
export function getVisitorId(): string | null {
    try {
        const existing = localStorage.getItem(STORAGE_KEY);
        if (existing && UUID_PATTERN.test(existing)) return existing;

        const created = crypto.randomUUID();
        localStorage.setItem(STORAGE_KEY, created);
        return created;
    } catch {
        return null;
    }
}