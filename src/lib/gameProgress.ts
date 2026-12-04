import type { StoredGameProgress } from "../constants/types";
import { shouldBypassGamePersistence } from "./developerSettings";

const STORAGE_KEY_PREFIX = "middle.game-progress.v1";

function storageKey(dateKey: string) {
    return `${STORAGE_KEY_PREFIX}.${dateKey}`;
}

function isWord(value: unknown): value is string {
    return typeof value === "string" && /^[A-Z]{4}$/.test(value);
}

export function loadGameProgress(dateKey: string, startWord: string): StoredGameProgress | null {
    if (typeof window === "undefined" || shouldBypassGamePersistence()) return null;

    try {
        const stored = JSON.parse(
            window.localStorage.getItem(storageKey(dateKey)) ?? "null",
        ) as Partial<StoredGameProgress> | null;

        if (
            stored?.version !== 1 ||
            stored.dateKey !== dateKey ||
            !Array.isArray(stored.submittedWords) ||
            stored.submittedWords.length === 0 ||
            stored.submittedWords[0] !== startWord ||
            !stored.submittedWords.every(isWord) ||
            typeof stored.guess !== "string" ||
            !/^[A-Z]{0,4}$/.test(stored.guess) ||
            !Array.isArray(stored.wordBank) ||
            !stored.wordBank.every(isWord)
        ) {
            return null;
        }

        return stored as StoredGameProgress;
    } catch {
        return null;
    }
}

export function saveGameProgress(
    dateKey: string,
    submittedWords: string[],
    guess: string,
    wordBank: string[],
) {
    if (typeof window === "undefined" || shouldBypassGamePersistence()) return;

    try {
        const stored: StoredGameProgress = {
            version: 1,
            dateKey,
            submittedWords,
            guess,
            wordBank,
        };
        window.localStorage.setItem(storageKey(dateKey), JSON.stringify(stored));
    } catch {
        // Progress remains available in memory when storage is unavailable.
    }
}

export function clearGameProgress(dateKey: string) {
    if (typeof window === "undefined" || shouldBypassGamePersistence()) return;

    try {
        window.localStorage.removeItem(storageKey(dateKey));
    } catch {
        // A stale draft is harmless when storage is unavailable.
    }
}
