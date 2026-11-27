import type { GameResult, StepDistributionRow, StoredGameStats } from "../constants/types";

const STORAGE_KEY = "middle.game-stats.v1";

export function loadGameResults(): GameResult[] {
    if (typeof window === "undefined") return [];

    try {
        const stored = JSON.parse(
            window.localStorage.getItem(STORAGE_KEY) ?? "null",
        ) as StoredGameStats | null;
        return stored?.version === 1 && Array.isArray(stored.results) ? stored.results : [];
    } catch {
        return [];
    }
}

export function recordGameResult(result: GameResult): GameResult[] {
    const otherResults = loadGameResults().filter(
        (saved) => saved.puzzleNumber !== result.puzzleNumber || saved.dateKey !== result.dateKey,
    );
    const results = [...otherResults, result].sort((left, right) =>
        left.dateKey.localeCompare(right.dateKey),
    );

    try {
        const stored: StoredGameStats = { version: 1, results };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
        // The current result remains available in memory when storage is unavailable.
    }

    return results;
}

export function buildStepDistribution(results: readonly GameResult[]): StepDistributionRow[] {
    return [0, 1, 2, 3, 4, 5].map((additionalSteps) => ({
        key: additionalSteps === 5 ? "5-plus" : String(additionalSteps),
        label:
            additionalSteps === 0
                ? "Optimal"
                : additionalSteps === 5
                    ? "+5 or more"
                    : `+${additionalSteps}`,
        additionalSteps: additionalSteps === 5 ? "5+" : additionalSteps,
        attempts: results.filter((result) =>
            additionalSteps === 5 ? result.extraSteps >= 5 : result.extraSteps === additionalSteps,
        ).length,
    }));
}
