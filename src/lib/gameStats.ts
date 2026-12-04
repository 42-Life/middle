import type {
    GameResult,
    GameStatsSummary,
    StepDistributionRow,
    StoredGameStats,
} from "../constants/types";
import { shouldBypassGamePersistence } from "./developerSettings";

const STORAGE_KEY = "middle.game-stats.v1";

export function loadGameResults(): GameResult[] {
    if (typeof window === "undefined" || shouldBypassGamePersistence()) return [];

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
        if (shouldBypassGamePersistence()) return results;
        const stored: StoredGameStats = { version: 1, results };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
        // The current result remains available in memory when storage is unavailable.
    }

    return results;
}

export function buildStepDistribution(results: readonly GameResult[]): StepDistributionRow[] {
    return [0, 1, 2, 3, 4, 5, 6].map((additionalSteps) => ({
        key: additionalSteps === 6 ? "over-5" : String(additionalSteps),
        label: additionalSteps === 6 ? ">" : String(additionalSteps),
        additionalSteps: additionalSteps === 6 ? "over-5" : additionalSteps,
        attempts: results.filter((result) =>
            additionalSteps === 6 ? result.extraSteps > 5 : result.extraSteps === additionalSteps,
        ).length,
    }));
}

function dayNumber(dateKey: string) {
    const [year, month, day] = dateKey.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function summarizeGameResults(results: readonly GameResult[]): GameStatsSummary {
    const uniqueDays = [...new Set(results.map((result) => result.dateKey))]
        .map(dayNumber)
        .sort((left, right) => left - right);
    let longestStreak = 0;
    let runningStreak = 0;

    uniqueDays.forEach((day, index) => {
        runningStreak = index > 0 && day === uniqueDays[index - 1] + 1 ? runningStreak + 1 : 1;
        longestStreak = Math.max(longestStreak, runningStreak);
    });

    const today = dayNumber(
        `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(
            new Date().getDate(),
        ).padStart(2, "0")}`,
    );
    const lastDay = uniqueDays.at(-1);
    const currentStreak = lastDay === today || lastDay === today - 1 ? runningStreak : 0;
    const wins = results.length;

    return {
        wins,
        winRate: wins > 0 ? 100 : 0,
        currentStreak,
        longestStreak,
        averageExtraSteps:
            wins > 0 ? results.reduce((total, result) => total + result.extraSteps, 0) / wins : 0,
    };
}
