import {createDailyPuzzle, type DailyPuzzle, type DailyPuzzleConfig, getLocalDateKey} from "./dailyPuzzle.ts";
import {useMemo} from 'react';
import {findOptimalSolution} from "./optimalSolution.ts";

export default function yesterdaySolution(puzzle:DailyPuzzle, wordListSource:readonly string[], puzzleConfig:DailyPuzzleConfig) {
    // Step 2: Get yesterday's date using current puzzle's date
    const yesterdayDateKey = useMemo(() => {
        const [year, month, day] = puzzle.dateKey.split("-").map(Number);

        const yesterday = new Date(year, month-1, day); // month -1 since Java uses zero-based month indexing. Ie January = 0
        yesterday.setDate(yesterday.getDate() - 1); // gets yesterday's

        return getLocalDateKey(yesterday);
    }, [puzzle.dateKey]);

    // Step 3: Generate yesterday's puzzle using deterministic schedule
    const yesterdayPuzzle:DailyPuzzle = useMemo(() =>
            createDailyPuzzle(wordListSource, puzzleConfig, yesterdayDateKey)
        , [wordListSource, puzzleConfig, yesterdayDateKey]
    )

    // Step 4: Calculate yesterday's optimal solution
    return useMemo(() =>
        findOptimalSolution(wordListSource, yesterdayPuzzle.startWord, yesterdayPuzzle.finishWord)
        , [wordListSource, yesterdayPuzzle]
    );
}



