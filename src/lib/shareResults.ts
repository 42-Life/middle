import type { GameResult } from "../constants/types";

const RESULTS_URL =
    // "https://midd.le"
    "https://middle-omega.vercel.app"
;

export function buildShareText(result: GameResult, darkMode: boolean) {
    const unmatchedTile = darkMode ? "⬛" : "⬜";
    const rows = result.words.map((word) =>
        word
            .split("")
            .map((letter, index) => (letter === result.finishWord[index] ? "🟩" : unmatchedTile))
            .join(""),
    );
    const date = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(`${result.dateKey}T00:00:00`));

    return [
        `Middle #${String(result.puzzleNumber).padStart(3, "0")}`,
        date,
        "",
        ...rows,
        "",
        RESULTS_URL,
    ].join("\n");
}
