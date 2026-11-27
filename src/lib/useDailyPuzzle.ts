import { useEffect, useMemo, useState } from "react";
import {
    createDailyPuzzle,
    getLocalDateKey,
    type DailyPuzzleConfig,
} from "./dailyPuzzle";

export function useDailyPuzzle(
    wordListSource: readonly string[],
    config: DailyPuzzleConfig,
) {
    const [dateKey, setDateKey] = useState(() => getLocalDateKey());

    useEffect(() => {
        let timeoutId: number;

        const updateDateAndScheduleNextMidnight = () => {
            setDateKey(getLocalDateKey());

            const now = new Date();
            const nextMidnight = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() + 1,
                0,
                0,
                0,
                50,
            );
            timeoutId = window.setTimeout(
                updateDateAndScheduleNextMidnight,
                nextMidnight.getTime() - now.getTime(),
            );
        };

        const updateAfterTabResume = () => {
            if (document.visibilityState === "visible") setDateKey(getLocalDateKey());
        };

        updateDateAndScheduleNextMidnight();
        document.addEventListener("visibilitychange", updateAfterTabResume);

        return () => {
            window.clearTimeout(timeoutId);
            document.removeEventListener("visibilitychange", updateAfterTabResume);
        };
    }, []);

    return useMemo(
        () => createDailyPuzzle(wordListSource, config, dateKey),
        [config, dateKey, wordListSource],
    );
}
