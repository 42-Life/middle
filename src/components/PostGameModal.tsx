// import { useEffect, useMemo, useState } from "react";
// import { styles } from "../constants/styles";
// import type { GameResult, GameStatsSummary, StepDistributionRow } from "../constants/types";
// import { buildShareText } from "../lib/shareResults";
// import { GuessDistributionChart } from "./GuessDistributionChart";
//
// function timeUntilLocalMidnight(now: Date) {
//     const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
//     const totalMinutes = Math.max(0, Math.ceil((midnight.getTime() - now.getTime()) / 60_000));
//     const hours = Math.floor(totalMinutes / 60);
//     const minutes = totalMinutes % 60;
//     return `${hours} ${hours === 1 ? "hr" : "hrs"}, ${minutes} ${minutes === 1 ? "min" : "mins"}`;
// }
//
// export function PostGameModal({
//                                   result,
//                                   distribution,
//                                   summary,
//                                   darkMode,
//                                   onClose,
//                               }: {
//     result: GameResult;
//     distribution: readonly StepDistributionRow[];
//     summary: GameStatsSummary;
//     darkMode: boolean;
//     onClose: () => void;
// }) {
//     const [now, setNow] = useState(() => new Date());
//     const [copied, setCopied] = useState(false);
//     const shareText = useMemo(() => buildShareText(result, darkMode), [darkMode, result]);
//
//     useEffect(() => {
//         const interval = window.setInterval(() => setNow(new Date()), 30_000);
//         return () => window.clearInterval(interval);
//     }, []);
//
//     useEffect(() => {
//         const closeOnEscape = (event: KeyboardEvent) => {
//             if (event.key === "Escape") onClose();
//         };
//         window.addEventListener("keydown", closeOnEscape);
//         return () => window.removeEventListener("keydown", closeOnEscape);
//     }, [onClose]);
//
//     const copyResults = async () => {
//         try {
//             let copied = false;
//             if (navigator.clipboard?.writeText) {
//                 try {
//                     await navigator.clipboard.writeText(shareText);
//                     copied = true;
//                 } catch {
//                     copied = false;
//                 }
//             }
//
//             if (!copied) {
//                 const textArea = document.createElement("textarea");
//                 textArea.value = shareText;
//                 textArea.style.position = "fixed";
//                 textArea.style.opacity = "0";
//                 document.body.appendChild(textArea);
//                 textArea.select();
//                 copied = document.execCommand("copy");
//                 textArea.remove();
//             }
//
//             if (!copied) throw new Error("Copy command was rejected");
//             setCopied(true);
//         } catch {
//             setCopied(false);
//         }
//     };
//
//     return (
//         <div className={styles.modalLayer} onMouseDown={onClose}>
//             <section
//                 aria-labelledby="post-game-title"
//                 aria-modal="true"
//                 className={`${styles.modalPanel} ${styles.postGamePanel}`}
//                 onMouseDown={(event) => event.stopPropagation()}
//                 role="dialog"
//             >
//                 <h2 className={styles.postGameTitle} id="post-game-title">
//                     Today’s Challenge
//                 </h2>
//                 <p className={styles.postGamePair}>
//                     {result.startWord} to {result.finishWord}
//                 </p>
//                 <div className={styles.todayStats}>
//                     <div>
//                         <span>You Used</span>
//                         <strong>{result.guesses}</strong>
//                         <span>Steps</span>
//                     </div>
//                     <div>
//                         <span>Above Optimal</span>
//                         <strong>{result.extraSteps}</strong>
//                         <span>Steps</span>
//                     </div>
//                     <div>
//                         <span>Best Case</span>
//                         <strong>{result.optimalGuesses}</strong>
//                         <span>Steps</span>
//                     </div>
//                 </div>
//                 <h3 className={styles.distributionTitle}>Guess Distribution</h3>
//                 <GuessDistributionChart
//                     distribution={distribution}
//                     highlightedExtraSteps={result.extraSteps}
//                 />
//                 <div className={styles.resultTotals}>
//                     <div>
//                         <strong>{summary.wins}</strong>
//                         <span>Wins</span>
//                     </div>
//                     <div>
//                         <strong>{summary.winRate}</strong>
//                         <span>% Won</span>
//                     </div>
//                     <div>
//                         <strong>{summary.currentStreak}</strong>
//                         <span>Streak</span>
//                     </div>
//                     <div>
//                         <strong>{summary.longestStreak}</strong>
//                         <span>Longest</span>
//                     </div>
//                 </div>
//                 <div className={styles.postGameActions}>
//                     <p className={styles.nextPuzzle}>
//                         Next middle in <strong>{timeUntilLocalMidnight(now)}</strong>
//                     </p>
//                     <button className={styles.copyResultsButton} onClick={copyResults} type="button">
//                         <img src="/assets/copy-results.svg" alt="" />
//                         {copied ? "Copied" : "Copy Results"}
//                     </button>
//                 </div>
//             </section>
//         </div>
//     );
// }


import type { GameResult, OptimalSolution } from "../constants/types";
import type { ComponentProps, ReactNode } from "react";

import { GuessDistributionChart } from "./GuessDistributionChart";
import { StatsPager } from "./StatsPager";
import { styles } from "../constants/styles";

type PostGameModalProps = {
    result: GameResult | null;
    distribution: ComponentProps<typeof GuessDistributionChart>["distribution"];
    summary: {
        currentStreak: number;
        wins: number;
        longestStreak: number;
    };
    startWord: string;
    finishWord: string;
    yesterdaySolution: OptimalSolution | null;
    footer: ReactNode;
    onClose: () => void;
};

export function PostGameModal({
                                  result,
                                  distribution,
                                  summary,
                                  startWord,
                                  finishWord,
                                  yesterdaySolution,
                                  footer,
                                  onClose,
                              }: PostGameModalProps) {
    return (
        <div className={styles.modalLayer} onMouseDown={onClose}>
            <section
                aria-labelledby="game-modal-title"
                aria-modal="true"
                className={`${styles.modalPanel} ${styles.modalPanelStats}`}
                onMouseDown={(event) => event.stopPropagation()}
                role="dialog"
            >
                {/* Header */}
                <header className={styles.modalHeader}>
                    <h2 className={styles.modalTitle} id="game-modal-title">
                        Today's Game
                    </h2>

                    <p className={styles.modalBrand}>
                        {startWord} to {finishWord}
                    </p>
                </header>

                {/* Statistics and pager */}
                <div className={styles.statsLayout}>
                    <StatsPager
                        pages={[
                            {
                                label: "today's stats",
                                content: (
                                    <>
                                        <h3>Today's Stats</h3>

                                        <div className={styles.todayStats}>
                                            <div>
                                                <strong>{result?.guesses ?? "—"}</strong>
                                                <span>Steps</span>
                                            </div>
                                            <div>
                                                <strong>{result?.extraSteps ?? "—"}</strong>
                                                <span>Steps</span>
                                            </div>
                                            <div>
                                                <strong>{result?.optimalGuesses ?? "—"}</strong>
                                                <span>Steps</span>
                                            </div>
                                        </div>

                                        <div className={styles.statsLabels}>
                                            <span>Your Path</span>
                                            <span>Above Optimal</span>
                                            <span>Best Path</span>
                                        </div>

                                        <h3>Guess Distribution</h3>

                                        <GuessDistributionChart
                                            distribution={distribution}
                                            highlightedExtraSteps={result?.extraSteps}
                                        />
                                    </>
                                ),
                            },
                            {
                                label: "overall stats",
                                content: (
                                    <>
                                        <h3>Overall Stats</h3>

                                        <div className={styles.statsAllTime}>
                                            <div>
                                                <strong>{summary.currentStreak}</strong>
                                                <span>Days</span>
                                            </div>
                                            <div>
                                                <strong>{summary.wins}</strong>
                                                <span>Games</span>
                                            </div>
                                            <div>
                                                <strong>{summary.longestStreak}</strong>
                                                <span>Days</span>
                                            </div>
                                        </div>

                                        <div className={styles.statsLabels}>
                                            <span>Current Streak</span>
                                            <span>Win Count</span>
                                            <span>Longest Streak</span>
                                        </div>

                                        <h3>Yesterday's Solution</h3>

                                        <div className={styles.yesterdaySolution}>
                                            {yesterdaySolution ? (
                                                yesterdaySolution.words.map((word, index) => (
                                                    <span
                                                        key={`${word}-${index}`}
                                                        className={
                                                            index === 0 ||
                                                            index === yesterdaySolution.words.length - 1
                                                                ? styles.solutionEndpoint
                                                                : ""
                                                        }
                                                    >
                                                        {word}
                                                    </span>
                                                ))
                                            ) : (
                                                <span>Solution unavailable</span>
                                            )}
                                        </div>
                                    </>
                                ),
                            },
                        ]}
                    />

                    {/* Existing countdown and copy-results footer */}
                    {footer}
                </div>
            </section>
        </div>
    );
}
