import { useEffect, useMemo, useState } from "react";
import { styles } from "../constants/styles";
import type { GameResult, StepDistributionRow } from "../constants/types";
import { buildShareText } from "../lib/shareResults";
import { StatsDistributionTable } from "./StatsDistributionTable";

function timeUntilLocalMidnight(now: Date) {
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
    const totalMinutes = Math.max(0, Math.ceil((midnight.getTime() - now.getTime()) / 60_000));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours} ${hours === 1 ? "hour" : "hours"}, ${minutes} ${
        minutes === 1 ? "minute" : "minutes"
    }`;
}

export function PostGameModal({
                                  result,
                                  distribution,
                                  darkMode,
                                  onClose,
                              }: {
    result: GameResult;
    distribution: readonly StepDistributionRow[];
    darkMode: boolean;
    onClose: () => void;
}) {
    const [now, setNow] = useState(() => new Date());
    const [shareStatus, setShareStatus] = useState("");
    const shareText = useMemo(() => buildShareText(result, darkMode), [darkMode, result]);

    useEffect(() => {
        const interval = window.setInterval(() => setNow(new Date()), 30_000);
        return () => window.clearInterval(interval);
    }, []);

    useEffect(() => {
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [onClose]);

    const copyResults = async () => {
        try {
            let copied = false;
            if (navigator.clipboard?.writeText) {
                try {
                    await navigator.clipboard.writeText(shareText);
                    copied = true;
                } catch {
                    copied = false;
                }
            }

            if (!copied) {
                const textArea = document.createElement("textarea");
                textArea.value = shareText;
                textArea.style.position = "fixed";
                textArea.style.opacity = "0";
                document.body.appendChild(textArea);
                textArea.select();
                copied = document.execCommand("copy");
                textArea.remove();
            }

            if (!copied) throw new Error("Copy command was rejected");
            setShareStatus("Results copied");
        } catch {
            setShareStatus("Select the results below to copy manually");
        }
    };

    const shareResults = async () => {
        if (!navigator.share) {
            await copyResults();
            return;
        }

        try {
            await navigator.share({
                title: `Middle #${String(result.puzzleNumber).padStart(3, "0")}`,
                text: shareText,
            });
            setShareStatus("Results shared");
        } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") return;
            await copyResults();
        }
    };

    return (
        <div className={styles.modalLayer} onMouseDown={onClose}>
            <section
                aria-labelledby="post-game-title"
                aria-modal="true"
                className={`${styles.modalPanel} ${styles.postGamePanel}`}
                onMouseDown={(event) => event.stopPropagation()}
                role="dialog"
            >
                <header className={styles.postGameHeader}>
                    <h2 id="post-game-title">Congratulations!</h2>
                    <p>
                        {result.startWord} to {result.finishWord}
                    </p>
                </header>

                <div className={styles.postGameBody}>
                    <section>
                        <h3>Today’s Challenge</h3>
                        <p>
                            You used <strong>{result.guesses} guesses</strong>
                        </p>
                        <p>
                            The best solution was <strong>{result.optimalGuesses} guesses</strong>
                        </p>
                    </section>

                    <section>
                        <h3>Stats</h3>
                        <StatsDistributionTable distribution={distribution} />
                    </section>

                    <section className={styles.shareSection}>
                        <h3>Share</h3>
                        <button onClick={shareResults} type="button">
                            Share
                        </button>
                        <button onClick={copyResults} type="button">
                            Copy results
                        </button>
                        <span aria-live="polite">{shareStatus}</span>
                        <textarea
                            aria-label="Share results text"
                            className={styles.sharePreview}
                            onFocus={(event) => event.currentTarget.select()}
                            readOnly
                            value={shareText}
                        />
                    </section>
                </div>

                <p className={styles.nextPuzzle}>
                    Next middle in <strong>{timeUntilLocalMidnight(now)}</strong>
                </p>
            </section>
        </div>
    );
}
