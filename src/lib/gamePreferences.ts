
import { shouldBypassGamePersistence } from "./developerSettings";

const STORAGE_KEY = "middle.game-preferences.v1";

// 1. Define the preferences that should be saved.
export type GamePreferences = {
    suggestionMode: boolean;
    wordBankMode: boolean;
};

// 2. Define the default preferences for new players.
const DEFAULT_PREFERENCES: GamePreferences = {
    suggestionMode: true,
    wordBankMode: false,
};

// 3. Load saved preferences from localStorage.
export function loadGamePreferences(): GamePreferences {
    if (typeof window === "undefined" || shouldBypassGamePersistence()) {
        return DEFAULT_PREFERENCES;
    }

    try {
        const stored = JSON.parse(
            window.localStorage.getItem(STORAGE_KEY) ?? "null",
        ) as Partial<GamePreferences> | null;

        // 4. Check that the saved preferences are valid.
        if (
            !stored ||
            typeof stored.suggestionMode !== "boolean" ||
            typeof stored.wordBankMode !== "boolean"
        ) {
            return DEFAULT_PREFERENCES;
        }

        return {
            suggestionMode: stored.suggestionMode,
            wordBankMode: stored.wordBankMode,
        };
    } catch {
        return DEFAULT_PREFERENCES;
    }
}

// 5. Save the current preferences.
export function saveGamePreferences(preferences: GamePreferences) {
    if (typeof window === "undefined" || shouldBypassGamePersistence()) {
        return;
    }

    try {
        window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(preferences),
        );
    } catch {
        // Preferences remain available in memory if storage is unavailable.
    }
}
