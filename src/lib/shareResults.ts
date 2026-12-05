import type { GameResult } from "../constants/types";

const RESULTS_URL =
    // "https://midd.le"
    "https://middle-omega.vercel.app"
;

function buildNumGuessesDisplay(result: GameResult): String {
    let extraSteps =  result.guesses - result.optimalGuesses;
    // let outputStr = "| "

    // if (extraSteps < 0) {
    //     throw new Error("Incorrect calculation of extra steps, or bad value for optimal guesses / actual guesses")
    // }

    if (extraSteps == 0) {
        return "| ⭐️" // star denotes perfect game
    } else {
        return `| +${extraSteps.toString()}`;
    }
}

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
        `Middle #${String(result.puzzleNumber).padStart(3, "0")} ${buildNumGuessesDisplay(result)}`,
        date,
        "",
        ...rows,
        "",
        RESULTS_URL,
    ].join("\n");
}

/* FORMAT:

Middle #123 | +{steps}
[][][][]
[][][][]
...
[][][][]

 */
