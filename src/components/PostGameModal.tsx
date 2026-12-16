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

    // const stepDisplay:string = result!=null ? `(${result.optimalGuesses} steps)` : "";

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
                        footer={footer}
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
                                                <strong>{result?.extraSteps != null ? `+${result.extraSteps}` : "-"}</strong>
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
                    {/*{footer}*/}
                </div>
            </section>
        </div>
    );
}
