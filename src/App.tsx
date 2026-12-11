import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GuessDistributionChart } from "./components/GuessDistributionChart";
import { PostGameModal } from "./components/PostGameModal";
import { HowToPlayModal } from "./components/HowToPlayModal";
import { styles } from "./constants/styles";
import type {GameResult, menuLink, ModalName, OptimalSolution} from "./constants/types";
import {
    buildStepDistribution,
    loadGameResults,
    recordGameResult,
    summarizeGameResults,
} from "./lib/game-state/gameStats.ts";
// Persistence
import { clearGameProgress, loadGameProgress, saveGameProgress } from "./lib/game-state/gameProgress.ts";
import { loadGamePreferences, saveGamePreferences } from "./lib/game-state/gamePreferences.ts";

// Stats Display Post Game
import { findOptimalSolution } from "./lib/optimalSolution";
import {type DailyPuzzle, type DailyPuzzleConfig} from "./lib/dailyPuzzle";
import { useDailyPuzzle } from "./lib/useDailyPuzzle";
import yesterdaySolution from "./lib/yesterdaySolution.ts";
import { buildShareText } from "./lib/shareResults";
import {StatsPager} from "./components/StatsPager.tsx";
import posthog from "./lib/analytics/posthog.ts";
import { logger } from "./lib/analytics/logger.ts";

// Analytics
import {
    trackPuzzleStarted,
    trackPuzzleStep,
    trackPuzzleCompleted,
    type SolutionBucket, trackPuzzleCopyShared
} from "./lib/analytics/analytics.ts";

// CONSTANTS
const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const MAX_WORD_BANK_WORDS = 8;

// TODO: Reintroduce the dark-mode preference when a light theme is implemented.

function trackGameModeChange(
    // Tracks when a user changes their game mode, and which section they changed it from
    mode: "suggestion" | "word_bank",
    enabled: boolean,
    source: "preferences" | "how_to_play" | "onboarding",
) {
    posthog.capture("game_mode_changed", { mode, enabled, source });
}

function isNextWord(word: string, previousWord: string) {
    return (
        word !== previousWord &&
        word.length === previousWord.length &&
        word.split("").filter((letter, index) => letter !== previousWord[index]).length === 1
    );
}

const modalTitles: Record<ModalName, string> = {
    "how-to": "How To Play",
    stats: "Your Stats",
    privacy: "Privacy",
    preferences: "Game Modes",
    about: "About",
};

function PreferenceSwitch({
                              checked,
                              label,
                              onChange,
                          }: {
    checked: boolean;
    label: string;
    onChange: () => void;
}) {
    return (
        <button
            aria-checked={checked}
            aria-label={label}
            className={`${styles.switch}${checked ? ` ${styles.switchOn}` : ""}`}
            onClick={onChange}
            role="switch"
            type="button"
        >
            <span className={styles.switchThumb} />
        </button>
    );
}


function timeUntilLocalMidnight(now: Date) {
    const midnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0, 0, 0, 0,
    );

    const totalMinutes = Math.max(
        0,
        Math.ceil((midnight.getTime() - now.getTime()) / 60_000),
    );

    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    return `${hours} ${hours === 1 ? "hr" : "hrs"}, ${minutes} ${minutes === 1 ? "min" : "mins"}`;
}

function StatsFooter({ result }: { result: GameResult | null }) {
    const [now, setNow] = useState(() => new Date());
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const interval = window.setInterval(
            () => setNow(new Date()),
            30_000,
        );

        return () => window.clearInterval(interval);
    }, []);

    const copyResults = async () => {
        if (!result) return;

        const shareText = buildShareText(result, true);

        try {
            let success = false;

            if (navigator.clipboard?.writeText) {
                try {
                    await navigator.clipboard.writeText(shareText);
                    success = true;
                } catch {
                    success = false;
                }
            }

            // Fallback for browsers without clipboard access.
            if (!success) {
                const textArea = document.createElement("textarea");

                textArea.value = shareText;
                textArea.style.position = "fixed";
                textArea.style.opacity = "0";

                document.body.appendChild(textArea);
                textArea.select();

                success = document.execCommand("copy");
                textArea.remove();
            }

            if (!success) {
                throw new Error("Copy failed");
            }

            setCopied(true);

            // Tracks event where user shares their puzzle. Also notes their guess data that's shared in copy-share
            trackPuzzleCopyShared({
                puzzle_number: result.puzzleNumber,
                puzzle_date: result.dateKey,
                guesses: result.guesses,
                extra_steps: result.extraSteps
            })

        } catch {
            logger.warn("results copy failed", { puzzle_number: result.puzzleNumber });
            setCopied(false);
        }
    };

    return (
        <div className={styles.statsFooter}>

            <p className={styles.nextPuzzle}>
                Next middle in{" "}
                <strong>{timeUntilLocalMidnight(now)}</strong>
            </p>

            <button
                className={styles.copyResultsButton}
                onClick={copyResults}
                type="button"
                disabled={!result}
            >
                <img src="/assets/copy-results.svg" alt="" />
                {copied ? "Copied" : "Copy Results"}
            </button>

        </div>
    );
}

function GameModal({
                       name,
                       onClose,
                       suggestionMode,
                       onSuggestionModeChange,
                       wordBankMode,
                       onWordBankModeChange,
                       distribution,
                       summary,
                       todayResult,
                       todayPuzzle,
                       yesterdaySolution,
                   }: {
    name: ModalName;
    onClose: () => void;
    suggestionMode: boolean;
    onSuggestionModeChange: () => void;
    wordBankMode: boolean;
    onWordBankModeChange: () => void;
    distribution: ReturnType<typeof buildStepDistribution>;
    summary: ReturnType<typeof summarizeGameResults>;
    todayResult: GameResult | null;
    todayPuzzle: DailyPuzzle;
    yesterdaySolution: OptimalSolution | null;
}) {
    const panelClass = {
        "how-to": styles.modalPanelHowTo,
        stats: styles.modalPanelStats,
        privacy: styles.modalPanelPrivacy,
        preferences: styles.modalPanelPreferences,
        about: styles.modalPanelAbout,
    }[name];

    return (
        <div className={styles.modalLayer} onMouseDown={onClose}>
            <section
                aria-labelledby="game-modal-title"
                aria-modal="true"
                className={`${styles.modalPanel} ${panelClass}`}
                onMouseDown={(event) => event.stopPropagation()}
                role="dialog"
            >
                {/*<header className={styles.modalHeader}>*/}
                {/*    <h2 className={styles.modalTitle} id="game-modal-title">*/}
                {/*        {modalTitles[name]}*/}
                {/*    </h2>*/}
                {/*    /!*<p className={styles.modalBrand}>middle</p>*!/*/}
                {/*</header>*/}
                <header className={styles.modalHeader}>
                    {name === "stats" ? (
                        <>
                            <h2 className={styles.modalTitle} id={'game-modal-title'}>
                                Today's Game
                            </h2>
                            <p className={styles.modalBrand}>
                                {todayPuzzle.startWord} to {todayPuzzle.finishWord}
                            </p>
                        </>
                    ) : (
                        <h2 className={styles.modalTitle} id={'game-modal-title'}>
                            {modalTitles[name]}
                        </h2>
                    )}
                </header>

                {name === "how-to" && (
                    <div className={styles.modalCopy}>
                        <div className={styles.modalSection}>
                            <strong>How it works</strong>
                            <p>Two random words are chosen every day:</p>
                            <p>a start word and a finish word.</p>
                        </div>
                        <div className={styles.modalSection}>
                            <strong>Your challenge?</strong>
                            <p>Get from the start word to the finish word in as few steps as possible.</p>
                        </div>
                        <div className={styles.modalSection}>
                            <strong>The caveat</strong>
                            <p>You can only change one letter at a time.</p>
                            <p>Each word must be exactly one letter different from the previous word.</p>
                        </div>
                    </div>
                )}

                {name === "about" && (
                    <div className={styles.modalCopy}>
                        <div className={styles.modalSection}>
                            <strong>How Middle Came to Be</strong>
                            <p>
                                I was inspired by Poople, created by Elias Furst. It’s a similar word ladder style
                                game with a pre-determined finish word, “poop”. I wanted to try my hand at
                                generalising the game, re-designing the UI, backend, and game logic from scratch to
                                work with arbitrary start and end words.
                            </p>
                        </div>
                        <div className={styles.modalSection}>
                            <strong>Who Am I</strong>
                            <p>
                                My name is Ajani Hickling, a final-year Computer Science student, specialising in
                                software development and UI/UX Design. My background spans from photography to
                                robotics. I want to keep creating things that create joy.
                            </p>
                        </div>
                        <div className={styles.modalSection}>
                            <strong>Who’s This For</strong>
                            <p>
                                Lovers of daily games worldwide, my friends who got me hooked on these kinds of
                                games, and my grandma (who I’m sure would play Poople if it didn’t always end in
                                poop)
                            </p>
                        </div>
                    </div>
                )}

                {name === "privacy" && (
                    <div className={styles.modalCopy}>
                        <div className={styles.modalSection}>
                            <strong>Your privacy</strong>
                            <p>
                                Middle keeps your game progress and puzzle statistics on your device. No account
                                or personal information is required to play.
                            </p>
                        </div>
                        <div className={styles.modalSection}>
                            <strong>Analytics</strong>
                            <p>
                                Middle uses anonymous analytics to understand how people use the game on a high level,
                                including visits, puzzle attempts, completion rates and solution statistics.
                            </p>
                        </div>
                        <div className={styles.modalSection}>
                            <strong>Game data</strong>
                            <p>Clearing your browser data may also clear your saved results and statistics.</p>
                        </div>
                    </div>
                )}

                {name === "stats" && (
                    <div className={styles.statsLayout}>
                        <StatsPager
                            footer={<StatsFooter result={todayResult}/>}
                            pages={[
                                {
                                    label: "today's stats",
                                    content: (
                                        <>
                                            <h3>Today's Stats</h3>

                                            <div className={styles.todayStats}>
                                                <div>
                                                    <strong>{todayResult?.guesses ?? "—"}</strong>
                                                    <span>Steps</span>
                                                </div>
                                                <div>
                                                    <strong>{todayResult?.extraSteps ?? "—"}</strong>
                                                    <span>Steps</span>
                                                </div>
                                                <div>
                                                    <strong>{todayResult?.optimalGuesses ?? "—"}</strong>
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
                                                highlightedExtraSteps={todayResult?.extraSteps}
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
                                                                index === 0 || index === yesterdaySolution.words.length - 1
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
                        {/*<StatsFooter result={todayResult} />*/}
                    </div>
                )}

                {/*{name === "stats" && (*/}
                {/*    <div className={styles.statsLayout}>*/}

                {/*        /!* STEP 1: SCROLLABLE MIDDLE *!/*/}
                {/*        <div className={styles.statsScroll}>*/}

                {/*            /!* Today's statistics *!/*/}
                {/*            <h3>Today's Stats</h3>*/}

                {/*            <div className={styles.todayStats}>*/}
                {/*                <div>*/}
                {/*                    <strong>{todayResult?.guesses ?? "—"}</strong>*/}
                {/*                    <span>Steps</span>*/}
                {/*                </div>*/}

                {/*                <div>*/}
                {/*                    <strong>{todayResult?.extraSteps ?? "—"}</strong>*/}
                {/*                    <span>Steps</span>*/}
                {/*                </div>*/}

                {/*                <div>*/}
                {/*                    <strong>{todayResult?.optimalGuesses ?? "—"}</strong>*/}
                {/*                    <span>Steps</span>*/}
                {/*                </div>*/}
                {/*            </div>*/}

                {/*            <div className={styles.statsLabels}>*/}
                {/*                <span>Your Path</span>*/}
                {/*                <span>Above Optimal</span>*/}
                {/*                <span>Best Path</span>*/}
                {/*            </div>*/}

                {/*            /!* Guess distribution *!/*/}
                {/*            <h3>Guess Distribution</h3>*/}

                {/*            <GuessDistributionChart*/}
                {/*                distribution={distribution}*/}
                {/*                highlightedExtraSteps={todayResult?.extraSteps}*/}
                {/*            />*/}

                {/*            /!* Overall statistics *!/*/}
                {/*            <h3>Overall Stats</h3>*/}

                {/*            <div className={styles.statsAllTime}>*/}
                {/*                <div>*/}
                {/*                    <strong>{summary.currentStreak}</strong>*/}
                {/*                    <span>Days</span>*/}
                {/*                </div>*/}

                {/*                <div>*/}
                {/*                    <strong>{summary.wins}</strong>*/}
                {/*                    <span>Games</span>*/}
                {/*                </div>*/}

                {/*                <div>*/}
                {/*                    <strong>{summary.longestStreak}</strong>*/}
                {/*                    <span>Days</span>*/}
                {/*                </div>*/}
                {/*            </div>*/}

                {/*            <div className={styles.statsLabels}>*/}
                {/*                <span>Current Streak</span>*/}
                {/*                <span>Win Count</span>*/}
                {/*                <span>Longest Streak</span>*/}
                {/*            </div>*/}

                {/*            /!* Yesterday's solution *!/*/}
                {/*            <h3>Yesterday's Solution</h3>*/}

                {/*            <div className={styles.yesterdaySolution}>*/}
                {/*                {yesterdaySolution ? (*/}
                {/*                    yesterdaySolution.words.map((word, index) => (*/}
                {/*                        <span*/}
                {/*                            key={`${word}-${index}`}*/}
                {/*                            className={*/}
                {/*                                index === 0 ||*/}
                {/*                                index === yesterdaySolution.words.length - 1*/}
                {/*                                    ? styles.solutionEndpoint*/}
                {/*                                    : ""*/}
                {/*                            }*/}
                {/*                        >*/}
                {/*            {word}*/}
                {/*        </span>*/}
                {/*                    ))*/}
                {/*                ) : (*/}
                {/*                    <span>Solution unavailable</span>*/}
                {/*                )}*/}
                {/*            </div>*/}

                {/*        </div>*/}

                {/*        /!* STEP 2: FIXED BOTTOM *!/*/}
                {/*        <StatsFooter result={todayResult} />*/}

                {/*    </div>*/}
                {/*)}*/}


                {/*{name === "stats" && (*/}
                {/*    <div className={styles.statsScreen}>*/}
                {/*        <h3>Today’s Game</h3>*/}
                {/*        <div className={styles.todayStats}>*/}
                {/*            <div>*/}
                {/*                <strong>{todayResult?.guesses ?? "—"}</strong>*/}
                {/*                <span>Steps Used</span>*/}
                {/*            </div>*/}
                {/*            <div>*/}
                {/*                <strong>{todayResult?.extraSteps ?? "—"}</strong>*/}
                {/*                <span>Above Optimal</span>*/}
                {/*            </div>*/}
                {/*            <div>*/}
                {/*                <strong>{todayResult?.optimalGuesses ?? "—"}</strong>*/}
                {/*                <span>Optimal Solution</span>*/}
                {/*            </div>*/}
                {/*        </div>*/}
                {/*        <h3>Guess Distribution</h3>*/}
                {/*        <GuessDistributionChart*/}
                {/*            distribution={distribution}*/}
                {/*            highlightedExtraSteps={todayResult?.extraSteps}*/}
                {/*        />*/}
                {/*        <h3>All Time Stats</h3>*/}
                {/*        <div className={styles.statsAllTime}>*/}
                {/*            <div>*/}
                {/*                <strong>{summary.currentStreak}</strong>*/}
                {/*                <span>Current Streak</span>*/}
                {/*            </div>*/}
                {/*            <div>*/}
                {/*                <strong>{summary.longestStreak}</strong>*/}
                {/*                <span>Longest Streak</span>*/}
                {/*            </div>*/}
                {/*            <div>*/}
                {/*                <strong>{summary.averageExtraSteps.toFixed(1)}</strong>*/}
                {/*                <span>Avg Extra Steps</span>*/}
                {/*            </div>*/}
                {/*            <div>*/}
                {/*                <strong>{summary.wins}</strong>*/}
                {/*                <span>Wins</span>*/}
                {/*            </div>*/}
                {/*            <div>*/}
                {/*                <strong>{summary.winRate}</strong>*/}
                {/*                <span>Win Rate %</span>*/}
                {/*            </div>*/}
                {/*        </div>*/}
                {/*    </div>*/}
                {/*)}*/}

                {name === "preferences" && (
                    <div className={styles.preferences}>
                        <div className={styles.preferenceRow}>
                            <div className={styles.preferenceText}>
                                <strong className={styles.preferenceLabel}>Word Bank mode</strong>
                                <span className={styles.preferenceHint}>Save with →, browse with ↑ / ↓</span>
                            </div>
                            <PreferenceSwitch
                                checked={wordBankMode}
                                label="Word Bank mode"
                                onChange={onWordBankModeChange}
                            />
                        </div>
                        <div className={styles.preferenceRow}>
                            <div className={styles.preferenceText}>
                                <strong className={styles.preferenceLabel}>Suggestion mode</strong>
                                <span className={styles.preferenceHint}>Show valid next words</span>
                            </div>
                            <PreferenceSwitch
                                checked={suggestionMode}
                                label="Suggestion mode"
                                onChange={onSuggestionModeChange}
                            />
                        </div>
                    </div>
                )}

                {name !== "stats" && (
                    <button className={styles.modalButton} onClick={onClose} type="button">
                        {name === "preferences" ? "Done" : "Start Playing"}
                    </button>
                )}
            </section>
        </div>
    );
}

function WordRow({
                     word,
                     submitted = false,
                     active = false,
                     winning = false,
                     finishWord,
                 }: {
    word: string;
    submitted?: boolean;
    active?: boolean;
    winning?: boolean;
    finishWord: string;
}) {
    return (
        <div
            className={`${styles.wordRow}${winning ? ` ${styles.winningRow}` : ""}`}
            aria-label={active ? `Current entry: ${word}` : word}
        >
            {Array.from({ length: 4 }, (_, index) => {
                const letter = word[index] ?? "";
                const isMatch = submitted && letter === finishWord[index];

                return (
                    <div
                        className={`${styles.letterBox}${isMatch ? ` ${styles.matchingLetter}` : ""}${active && index === word.length ? ` ${styles.activeLetter}` : ""}`}
                        key={index}
                        style={winning ? { animationDelay: `${index * 90}ms` } : undefined}
                    >
                        {letter}
                    </div>
                );
            })}
        </div>
    );
}

function Key({
                 children,
                 onPress,
                 wide = false,
                 label,
                 preserveFocus = false,
             }: {
    children: React.ReactNode;
    onPress: () => void;
    wide?: boolean;
    label?: string;
    preserveFocus?: boolean;
}) {
    return (
        <button
            className={`${styles.key}${wide ? ` ${styles.wideKey}` : ""}`}
            type="button"
            onClick={onPress}
            onPointerDown={(event) => {
                if (preserveFocus) event.preventDefault();
            }}
            aria-label={label}
        >
            {children}
        </button>
    );
}

export default function App({
                                wordListSource,
                                puzzleConfig,
                            }: {
    wordListSource: readonly string[];
    puzzleConfig: DailyPuzzleConfig;
}) {
    const puzzle = useDailyPuzzle(wordListSource, puzzleConfig);

    // yesterday's solution
    const yesterdayOptimalPath = yesterdaySolution(puzzle, wordListSource, puzzleConfig);

    const wordList = useMemo(
        () => new Set(wordListSource.map((word) => word.toUpperCase())),
        [wordListSource],
    );
    const [submittedWords, setSubmittedWords] = useState<string[]>([puzzle.startWord]);
    const [guess, setGuess] = useState("");
    const [message, setMessage] = useState("");
    const [complete, setComplete] = useState(false);
    const [hasHiddenAbove, setHasHiddenAbove] = useState(false);
    const [hasHiddenBelow, setHasHiddenBelow] = useState(false);
    const [activeModal, setActiveModal] = useState<ModalName | null>(null);
    // Onboarding display
    const [onboardingDismissed, setOnboardingDismissed] = useState(false);

    const [suggestionMode, setSuggestionMode] = useState(
        () => loadGamePreferences().suggestionMode
    );

    const [wordBankMode, setWordBankMode] = useState(
        () => loadGamePreferences().wordBankMode
    );

    function setModeThenClose(gameMode:string) {
        if (gameMode == "w") {
            setWordBankMode(true);
            trackGameModeChange("word_bank", true, "onboarding");
        } else if (gameMode == "s") {
            setSuggestionMode(true);
            trackGameModeChange("suggestion", true, "onboarding");
        }
        setOnboardingDismissed(true);
    }

    const [wordBank, setWordBank] = useState<string[]>([]);
    const [activeBankWord, setActiveBankWord] = useState("");
    const [isWordBankNavigating, setIsWordBankNavigating] = useState(false);
    const [bankBoundaryExitDirection, setBankBoundaryExitDirection] = useState<-1 | 1 | null>(null);
    const [draggingBankWord, setDraggingBankWord] = useState("");
    const [draggingSuggestionWord, setDraggingSuggestionWord] = useState("");
    const [entryShakeKey, setEntryShakeKey] = useState(0);
    const [wordBankShakeKey, setWordBankShakeKey] = useState(0);
    const [suggestionIndex, setSuggestionIndex] = useState(0);
    const [gameResults, setGameResults] = useState(loadGameResults);
    const [postGameResult, setPostGameResult] = useState<GameResult | null>(null);
    const [postGameOpen, setPostGameOpen] = useState(false);
    const [congratsVisible, setCongratsVisible] = useState(false);
    const [resultsLinkVisible, setResultsLinkVisible] = useState(false);
    const [hydratedDateKey, setHydratedDateKey] = useState("");
    const boardRef = useRef<HTMLDivElement>(null);
    const entryRef = useRef<HTMLDivElement>(null);
    const suggestionAreaRef = useRef<HTMLDivElement>(null);
    const wordBankButtonRefs = useRef(new Map<string, HTMLButtonElement>());
    const wordBankDragRef = useRef<{
        word: string;
        pointerId: number;
        startX: number;
        startY: number;
        moved: boolean;
        reorderEnabled: boolean;
    } | null>(null);
    const wordBankPointerWordRef = useRef("");
    const suggestionDragRef = useRef<{
        word: string;
        pointerId: number;
        startX: number;
        startY: number;
        moved: boolean;
        dropIndex: number | null;
    } | null>(null);
    const suppressSuggestionClickRef = useRef("");
    const suggestionScrollSelectionRef = useRef<number | null>(null);
    const entrySwipeRef = useRef<{
        pointerId: number;
        startX: number;
        startY: number;
    } | null>(null);
    const winTimersRef = useRef<number[]>([]);
    const formattedDate = useMemo(
        () =>
            new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
            }).format(new Date(`${puzzle.dateKey}T00:00:00`)),
        [puzzle.dateKey],
    );
    const previousWord = submittedWords.at(-1) ?? puzzle.startWord;
    const optimalSolution = useMemo(
        () => findOptimalSolution(wordListSource, puzzle.startWord, puzzle.finishWord),
        [puzzle.finishWord, puzzle.startWord, wordListSource],
    );
    const stepDistribution = useMemo(() => buildStepDistribution(gameResults), [gameResults]);
    const statsSummary = useMemo(() => summarizeGameResults(gameResults), [gameResults]);
    const suggestions = useMemo(
        () =>
            wordListSource
                .map((word) => word.toUpperCase())
                .filter((word) => word.startsWith(guess) && isNextWord(word, previousWord))
                .sort(),
        [guess, previousWord, wordListSource],
    );
    const normalizedSuggestionIndex = Math.min(suggestionIndex, Math.max(suggestions.length - 1, 0));
    const selectedSuggestion = suggestions[normalizedSuggestionIndex];
    const showWordBankLayout = wordBankMode && !congratsVisible && !resultsLinkVisible;
    const isCollapsingWordBankLayout = wordBankMode && complete && congratsVisible;

    const updateCenteredSuggestion = useCallback((area: HTMLDivElement) => {
        const options = Array.from(area.querySelectorAll<HTMLElement>('[role="option"]'));
        if (!options.length) return;

        const viewportCenter = area.scrollLeft + area.clientWidth / 2;
        const centeredIndex = options.reduce((closestIndex, option, index) => {
            const optionCenter = option.offsetLeft + option.offsetWidth / 2;
            const closestOption = options[closestIndex];
            const closestCenter = closestOption.offsetLeft + closestOption.offsetWidth / 2;
            return Math.abs(optionCenter - viewportCenter) < Math.abs(closestCenter - viewportCenter)
                ? index
                : closestIndex;
        }, 0);

        setSuggestionIndex((currentIndex) => {
            if (currentIndex === centeredIndex) return currentIndex;
            suggestionScrollSelectionRef.current = centeredIndex;
            return centeredIndex;
        });
        return options[centeredIndex];
    }, []);

    const handleSuggestionScroll = useCallback(
        (event: React.UIEvent<HTMLDivElement>) => {
            updateCenteredSuggestion(event.currentTarget);
        },
        [updateCenteredSuggestion],
    );

    useEffect(() => {

        try {
            // Load previously saved result if one exists
            const savedResult = loadGameResults().find(
                (result) => result.dateKey === puzzle.dateKey && result.puzzleNumber === puzzle.puzzleNumber,
            );

            // Load unfinished progress iff puzzle hasn't been completed alteady
            const savedProgress = savedResult
                ? null
                : loadGameProgress(puzzle.dateKey, puzzle.startWord);

            // Restore player's game state
            setSubmittedWords(savedResult?.words ?? savedProgress?.submittedWords ?? [puzzle.startWord]);
            setGuess(savedProgress?.guess ?? "");
            setMessage("");
            setComplete(Boolean(savedResult));
            setHasHiddenAbove(false);
            setHasHiddenBelow(false);
            setSuggestionIndex(0);
            setWordBank(savedProgress?.wordBank ?? []);
            setActiveBankWord("");
            setIsWordBankNavigating(false);
            setBankBoundaryExitDirection(null);
            setDraggingBankWord("");
            setDraggingSuggestionWord("");
            setWordBankShakeKey(0);
            setPostGameResult(savedResult ?? null);
            setPostGameOpen(false);
            setCongratsVisible(false);
            setResultsLinkVisible(Boolean(savedResult));
            winTimersRef.current.forEach(window.clearTimeout);
            winTimersRef.current = [];
            if (savedResult) clearGameProgress(puzzle.dateKey);
            setHydratedDateKey(puzzle.dateKey);
        } catch (error) {
            logger.error("Failed to restore puzzle progress", {
                puzzle_number: puzzle.puzzleNumber,
                puzzle_date: puzzle.dateKey,
                operation: "restore_progress",
                error_message: error instanceof Error ? error.message : String(error),
            })

            // Fallback to fresh puzzle if restoration fails
            setSubmittedWords([puzzle.startWord]);
            setGuess("");
            setMessage("");
            setComplete(false);
            setWordBank([]);
            setPostGameResult(null);
            setPostGameOpen(false);
            setCongratsVisible(false);
            setResultsLinkVisible(false);
        } finally {
            // Mark puzzle as hydrated, regardless of restoration failure/success
            setHydratedDateKey(puzzle.dateKey);
        }
    }, [puzzle.dateKey, puzzle.puzzleNumber, puzzle.startWord]);

    useEffect(() => {
        if (hydratedDateKey !== puzzle.dateKey) return;

        if (complete) {
            clearGameProgress(puzzle.dateKey);
            return;
        }

        saveGameProgress(puzzle.dateKey, submittedWords, guess, wordBank);
    }, [complete, guess, hydratedDateKey, puzzle.dateKey, submittedWords, wordBank]);

    useEffect(() => {
        saveGamePreferences({
            suggestionMode,
            wordBankMode,
        });
    }, [suggestionMode, wordBankMode]);

    useEffect(
        () => () => {
            winTimersRef.current.forEach(window.clearTimeout);
        },
        [],
    );

    useEffect(() => {
        setSuggestionIndex(suggestions.length > 2 ? 1 : 0);
    }, [guess, previousWord, suggestions.length]);

    useEffect(() => {
        if (wordBankMode) return;
        setActiveBankWord("");
        setIsWordBankNavigating(false);
        setBankBoundaryExitDirection(null);
    }, [wordBankMode]);

    useEffect(() => {
        if (!isWordBankNavigating || !activeBankWord) return;
        wordBankButtonRefs.current.get(activeBankWord)?.focus();
    }, [activeBankWord, isWordBankNavigating, wordBank]);

    useEffect(() => {
        const area = suggestionAreaRef.current;
        const activeOption = area?.querySelector<HTMLElement>('[aria-selected="true"]');
        if (!area || !activeOption) return;
        if (suggestionScrollSelectionRef.current === normalizedSuggestionIndex) {
            suggestionScrollSelectionRef.current = null;
            return;
        }

        const targetLeft =
            activeOption.offsetLeft - area.clientWidth / 2 + activeOption.offsetWidth / 2;
        area.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
    }, [normalizedSuggestionIndex, suggestions]);

    const updateScrollIndicators = useCallback(() => {
        const board = boardRef.current;
        if (!board) return;

        setHasHiddenAbove(board.scrollTop > 2);
        setHasHiddenBelow(board.scrollTop + board.clientHeight < board.scrollHeight - 2);
    }, []);

    const enterLetter = useCallback((letter: string) => {
        setMessage("");
        setActiveBankWord("");
        setIsWordBankNavigating(false);
        setBankBoundaryExitDirection(null);
        setGuess((current) => (current.length < 4 ? `${current}${letter}` : current));
        window.requestAnimationFrame(() => entryRef.current?.focus());
    }, []);

    const deleteLetter = useCallback(() => {
        setMessage("");
        setActiveBankWord("");
        setIsWordBankNavigating(false);
        setBankBoundaryExitDirection(null);
        setGuess((current) => current.slice(0, -1));
        window.requestAnimationFrame(() => entryRef.current?.focus());
    }, []);

    const submitWord = useCallback(
        (word: string) => {
            if (word.length < 4) {
                setMessage("Not enough letters");
                return;
            }

            if (!wordList.has(word)) {
                setMessage("Word not in word list");
                return;
            }

            if (word === previousWord) {
                setMessage("Word is the same as previous word");
                return;
            }

            if (!isNextWord(word, previousWord)) {
                setMessage("Word not one letter different");
                return;
            }

            if (word === puzzle.finishWord && !optimalSolution) {
                setMessage("Unable to calculate the optimal solution for this puzzle.");
                return;
            }

            const completedWords = [...submittedWords, word];
            setSubmittedWords(completedWords);

            // Confirms that a user has started a puzzle (made one submission). Store this anonymised data to PostHog
            // Also notes the game modes being used at the start
            if (submittedWords.length === 1) {
                logger.info("puzzle started", { puzzle_number: puzzle.puzzleNumber });
                trackPuzzleStarted({
                    puzzle_number: puzzle.puzzleNumber,
                    puzzle_date: puzzle.dateKey,
                    suggestion_mode: suggestionMode,
                    word_bank_mode: wordBankMode,
                })
            }

            // Track every valid move submitted. Allows for determining global average path lengths per puzzle
            trackPuzzleStep({
                puzzle_number: puzzle.puzzleNumber,
                puzzle_date: puzzle.dateKey,
                step_number: completedWords.length - 1, // what step is the user on?

                // Including mode metrics to determine whether game mode users get shorter/longer solutions on average
                suggestion_mode: suggestionMode,
                word_bank_mode: wordBankMode,
            })


            setWordBank((current) => current.filter((bankWord) => bankWord !== word));
            setActiveBankWord("");
            setIsWordBankNavigating(false);
            setBankBoundaryExitDirection(null);
            setGuess("");
            setMessage("");

            if (word === puzzle.finishWord) {
                const guesses = completedWords.length - 1;
                const optimalGuesses = optimalSolution!.guesses;
                const extraSteps = Math.max(0, guesses - optimalGuesses);

                // bucket for solution steps
                const solutionBucket:SolutionBucket =
                    extraSteps === 0 ? "optimal" :
                    extraSteps === 1 ? "+1" :
                    extraSteps === 2 ? "+2" :
                    extraSteps === 3 ? "+3" :
                    extraSteps === 4 ? "+4" :
                    extraSteps === 5 ? "+5" :
                    ">5"

                // track completed puzzle & quality of solution relative to optimal
                // Game modes at end of game noted as well
                trackPuzzleCompleted({
                    puzzle_number: puzzle.puzzleNumber,
                    puzzle_date: puzzle.dateKey,
                    guesses: guesses,
                    optimal_guesses: optimalGuesses,
                    extra_steps: extraSteps,
                    solution_bucket: solutionBucket,
                    suggestion_mode: suggestionMode,
                    word_bank_mode: wordBankMode,
                })

                const result: GameResult = {
                    puzzleNumber: puzzle.puzzleNumber,
                    dateKey: puzzle.dateKey,
                    startWord: puzzle.startWord,
                    finishWord: puzzle.finishWord,
                    guesses,
                    optimalGuesses,
                    extraSteps: extraSteps,
                    completedAt: new Date().toISOString(),
                    words: completedWords,
                    suggestionMode,
                };

                const updatedResults = recordGameResult(result);
                setGameResults(updatedResults);
                setPostGameResult(result);
                setComplete(true);
                setCongratsVisible(false);
                setResultsLinkVisible(false);
                winTimersRef.current.forEach(window.clearTimeout);
                winTimersRef.current = [
                    window.setTimeout(() => setCongratsVisible(true), 820),
                    window.setTimeout(() => {
                        setPostGameOpen(true);
                        setResultsLinkVisible(true);
                    }, 1900),
                ];
            }
        },
        [
            optimalSolution,
            previousWord,
            puzzle.dateKey,
            puzzle.finishWord,
            puzzle.puzzleNumber,
            puzzle.startWord,
            submittedWords,
            suggestionMode,
            wordBankMode,
            wordList,
        ],
    );

    const submitGuess = useCallback(() => {
        if (guess.length < 4) {
            setMessage("Not enough letters");
            return;
        }
        submitWord(guess);
    }, [guess, submitWord]);

    const fillSelectedSuggestion = useCallback(() => {
        setBankBoundaryExitDirection(null);

        if (!selectedSuggestion) {
            submitGuess();
            return;
        }

        if (guess !== selectedSuggestion) {
            setGuess(selectedSuggestion);
            setMessage("");
            return;
        }

        submitGuess();
    }, [guess, selectedSuggestion, submitGuess]);

    const moveSuggestion = useCallback(
        (direction: -1 | 1) => {
            if (suggestions.length < 2) return;
            setBankBoundaryExitDirection(null);
            setSuggestionIndex((current) =>
                Math.max(0, Math.min(current + direction, suggestions.length - 1)),
            );
        },
        [suggestions.length],
    );

    const startWordBankNavigation = useCallback((word: string) => {
        setActiveBankWord(word);
        setIsWordBankNavigating(true);
        setBankBoundaryExitDirection(null);
        setMessage("");
    }, []);

    const focusEntry = useCallback((boundaryDirection: -1 | 1 | null = null) => {
        setActiveBankWord("");
        setIsWordBankNavigating(false);
        setBankBoundaryExitDirection(boundaryDirection);
        window.requestAnimationFrame(() => entryRef.current?.focus());
    }, []);

    const sendEntryToWordBank = useCallback(() => {
        if (!guess) return false;

        if (guess.length !== 4) {
            setEntryShakeKey((key) => key + 1);
            setMessage("Not enough letters");
            return true;
        }

        if (!wordList.has(guess)) {
            setEntryShakeKey((key) => key + 1);
            setMessage("Word not in word list");
            return true;
        }

        if (!wordBank.includes(guess) && wordBank.length >= MAX_WORD_BANK_WORDS) {
            setEntryShakeKey((key) => key + 1);
            setMessage(`Word bank is limited to ${MAX_WORD_BANK_WORDS} words`);
            return true;
        }

        setWordBank((current) => (current.includes(guess) ? current : [...current, guess]));
        setGuess("");
        startWordBankNavigation(guess);
        return true;
    }, [guess, startWordBankNavigation, wordBank, wordList]);

    const moveWordBankSelection = useCallback(
        (direction: -1 | 1) => {
            if (!wordBank.length) return;

            const currentIndex = wordBank.indexOf(activeBankWord);
            if (currentIndex < 0) {
                startWordBankNavigation(direction < 0 ? wordBank[0] : wordBank.at(-1)!);
                return;
            }

            const nextIndex = currentIndex + direction;
            if (nextIndex < 0 || nextIndex >= wordBank.length) {
                focusEntry(direction);
                return;
            }

            startWordBankNavigation(wordBank[nextIndex]);
        },
        [activeBankWord, focusEntry, startWordBankNavigation, wordBank],
    );

    const reorderBankWord = useCallback((word: string, targetWord: string, placeAfter: boolean) => {
        if (word === targetWord) return;

        setWordBank((current) => {
            const fromIndex = current.indexOf(word);
            const targetIndex = current.indexOf(targetWord);
            if (fromIndex < 0 || targetIndex < 0) return current;

            const reordered = [...current];
            reordered.splice(fromIndex, 1);
            const insertionIndex = reordered.indexOf(targetWord) + (placeAfter ? 1 : 0);
            reordered.splice(insertionIndex, 0, word);
            return reordered;
        });
    }, []);

    const takeWordFromBank = useCallback(
        (word: string) => {
            setGuess(word);
            setWordBank((current) => current.filter((bankWord) => bankWord !== word));
            setMessage("");
            focusEntry();
        },
        [focusEntry],
    );

    const insertWordIntoBank = useCallback(
        (word: string, requestedIndex: number) => {
            const existingIndex = wordBank.indexOf(word);
            if (existingIndex < 0 && wordBank.length >= MAX_WORD_BANK_WORDS) {
                setWordBankShakeKey((key) => key + 1);
                setMessage(`Word bank is limited to ${MAX_WORD_BANK_WORDS} words`);
                return false;
            }

            const withoutWord = wordBank.filter((bankWord) => bankWord !== word);
            const adjustedIndex =
                existingIndex >= 0 && existingIndex < requestedIndex ? requestedIndex - 1 : requestedIndex;
            const insertionIndex = Math.max(0, Math.min(adjustedIndex, withoutWord.length));
            withoutWord.splice(insertionIndex, 0, word);
            setWordBank(withoutWord);
            setActiveBankWord("");
            setIsWordBankNavigating(false);
            setMessage("");
            return true;
        },
        [wordBank],
    );

    const beginBankWordDrag = useCallback(
        (event: React.PointerEvent<HTMLButtonElement>, word: string) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            wordBankPointerWordRef.current = word;
            wordBankDragRef.current = {
                word,
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                moved: false,
                reorderEnabled: isWordBankNavigating && activeBankWord === word,
            };
        },
        [activeBankWord, isWordBankNavigating],
    );

    const updateBankWordDrag = useCallback(
        (event: React.PointerEvent<HTMLButtonElement>) => {
            const drag = wordBankDragRef.current;
            if (!drag || drag.pointerId !== event.pointerId) return;

            const horizontalDistance = event.clientX - drag.startX;
            const verticalDistance = event.clientY - drag.startY;
            if (!drag.moved && Math.hypot(horizontalDistance, verticalDistance) < 8) return;

            drag.moved = true;
            if (!drag.reorderEnabled || Math.abs(horizontalDistance) > Math.abs(verticalDistance)) return;

            setDraggingBankWord(drag.word);

            const target = document
                .elementFromPoint(event.clientX, event.clientY)
                ?.closest<HTMLElement>("[data-word-bank-word]");
            const targetWord = target?.dataset.wordBankWord;
            if (targetWord) {
                const bounds = target.getBoundingClientRect();
                reorderBankWord(drag.word, targetWord, event.clientY > bounds.top + bounds.height / 2);
            }
        },
        [reorderBankWord],
    );

    const finishBankWordDrag = useCallback(
        (event: React.PointerEvent<HTMLButtonElement>) => {
            const drag = wordBankDragRef.current;
            if (!drag || drag.pointerId !== event.pointerId) return;

            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }
            const horizontalDistance = event.clientX - drag.startX;
            const verticalDistance = event.clientY - drag.startY;
            const wasSwipedHorizontally =
                drag.moved &&
                Math.abs(horizontalDistance) >= 44 &&
                Math.abs(horizontalDistance) > Math.abs(verticalDistance);
            const wasTapped = !drag.moved;
            wordBankDragRef.current = null;
            wordBankPointerWordRef.current = "";
            setDraggingBankWord("");
            if (wasSwipedHorizontally) {
                setWordBank((current) => current.filter((word) => word !== drag.word));
                focusEntry();
            } else if (wasTapped) {
                if (drag.reorderEnabled) {
                    submitWord(drag.word);
                } else {
                    startWordBankNavigation(drag.word);
                }
            }
        },
        [focusEntry, startWordBankNavigation, submitWord],
    );

    const cancelBankWordDrag = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
        const drag = wordBankDragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        wordBankDragRef.current = null;
        wordBankPointerWordRef.current = "";
        setDraggingBankWord("");
    }, []);

    const beginSuggestionDrag = useCallback(
        (event: React.PointerEvent<HTMLButtonElement>, word: string) => {
            if (!wordBankMode || complete) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            suggestionDragRef.current = {
                word,
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                moved: false,
                dropIndex: null,
            };
        },
        [complete, wordBankMode],
    );

    const updateSuggestionDrag = useCallback(
        (event: React.PointerEvent<HTMLButtonElement>) => {
            const drag = suggestionDragRef.current;
            if (!drag || drag.pointerId !== event.pointerId) return;

            if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) {
                return;
            }

            drag.moved = true;
            setDraggingSuggestionWord(drag.word);

            const list = document.querySelector<HTMLElement>("[data-word-bank-list]");
            if (!list) return;
            const listBounds = list.getBoundingClientRect();
            const isOverList =
                event.clientX >= listBounds.left - 24 &&
                event.clientX <= listBounds.right + 24 &&
                event.clientY >= listBounds.top &&
                event.clientY <= listBounds.bottom;
            if (!isOverList) {
                drag.dropIndex = null;
                return;
            }

            const target = document
                .elementFromPoint(event.clientX, event.clientY)
                ?.closest<HTMLElement>("[data-word-bank-word]");
            const targetWord = target?.dataset.wordBankWord;
            if (targetWord) {
                const targetIndex = wordBank.indexOf(targetWord);
                const bounds = target.getBoundingClientRect();
                drag.dropIndex = targetIndex + (event.clientY > bounds.top + bounds.height / 2 ? 1 : 0);
                return;
            }

            const firstWordBelowPointer = wordBank.findIndex((bankWord) => {
                const bounds = wordBankButtonRefs.current.get(bankWord)?.getBoundingClientRect();
                return bounds ? event.clientY < bounds.top + bounds.height / 2 : false;
            });
            drag.dropIndex = firstWordBelowPointer < 0 ? wordBank.length : firstWordBelowPointer;
        },
        [wordBank],
    );

    const finishSuggestionDrag = useCallback(
        (event: React.PointerEvent<HTMLButtonElement>) => {
            const drag = suggestionDragRef.current;
            if (!drag || drag.pointerId !== event.pointerId) return;

            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }
            if (drag.moved) suppressSuggestionClickRef.current = drag.word;
            if (drag.moved && drag.dropIndex !== null) {
                insertWordIntoBank(drag.word, drag.dropIndex);
            }
            suggestionDragRef.current = null;
            setDraggingSuggestionWord("");
        },
        [insertWordIntoBank],
    );

    const cancelSuggestionDrag = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
        const drag = suggestionDragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        suggestionDragRef.current = null;
        suppressSuggestionClickRef.current = drag.word;
        setDraggingSuggestionWord("");
    }, []);

    const beginEntrySwipe = useCallback(
        (event: React.PointerEvent<HTMLDivElement>) => {
            if (!wordBankMode || complete) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            entrySwipeRef.current = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
            };
        },
        [complete, wordBankMode],
    );

    const finishEntrySwipe = useCallback(
        (event: React.PointerEvent<HTMLDivElement>) => {
            const swipe = entrySwipeRef.current;
            if (!swipe || swipe.pointerId !== event.pointerId) return;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }
            entrySwipeRef.current = null;

            const horizontalDistance = event.clientX - swipe.startX;
            const verticalDistance = event.clientY - swipe.startY;
            if (horizontalDistance >= 44 && horizontalDistance > Math.abs(verticalDistance)) {
                sendEntryToWordBank();
            }
        },
        [sendEntryToWordBank],
    );

    const cancelEntrySwipe = useCallback(() => {
        entrySwipeRef.current = null;
    }, []);

    const acceptWordBankSelection = useCallback(() => {
        if (!isWordBankNavigating || !activeBankWord) return false;

        takeWordFromBank(activeBankWord);
        return true;
    }, [activeBankWord, isWordBankNavigating, takeWordFromBank]);

    const removeActiveWordBankWord = useCallback(() => {
        if (!isWordBankNavigating || !activeBankWord) return false;

        const currentIndex = wordBank.indexOf(activeBankWord);
        const remainingWords = wordBank.filter((word) => word !== activeBankWord);
        setWordBank(remainingWords);

        if (!remainingWords.length) {
            focusEntry();
        } else {
            startWordBankNavigation(
                remainingWords[Math.min(Math.max(currentIndex, 0), remainingWords.length - 1)],
            );
        }
        return true;
    }, [activeBankWord, focusEntry, isWordBankNavigating, startWordBankNavigation, wordBank]);

    useEffect(() => {
        const board = boardRef.current;
        if (!board) return;

        board.scrollTop = board.scrollHeight;
        updateScrollIndicators();
    }, [complete, submittedWords, updateScrollIndicators]);

    useEffect(() => {
        const board = boardRef.current;
        if (!board) return;

        const observer = new ResizeObserver(() => {
            board.scrollTo({ top: board.scrollHeight, behavior: "instant" }); // keep newest row visible
            updateScrollIndicators();
        });
        observer.observe(board);
        return () => observer.disconnect();
    }, [updateScrollIndicators]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (activeModal) {
                if (event.key === "Escape") setActiveModal(null);
                return;
            }

            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                if (isWordBankNavigating) {
                    event.preventDefault();
                    if (event.key === "ArrowLeft") {
                        acceptWordBankSelection();
                    } else if (activeBankWord) {
                        wordBankButtonRefs.current.get(activeBankWord)?.focus();
                    }
                    return;
                }

                if (event.key === "ArrowRight" && wordBankMode && !complete && sendEntryToWordBank()) {
                    event.preventDefault();
                    return;
                }

                if (suggestionMode && !complete && !message && suggestions.length) {
                    event.preventDefault();
                    moveSuggestion(event.key === "ArrowLeft" ? -1 : 1);
                }
                return;
            }

            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                if (wordBankMode && !complete && wordBank.length) {
                    event.preventDefault();
                    if (isWordBankNavigating) {
                        moveWordBankSelection(event.key === "ArrowUp" ? -1 : 1);
                    } else {
                        const direction = event.key === "ArrowUp" ? -1 : 1;
                        const continuingPastBoundary = bankBoundaryExitDirection === direction;
                        startWordBankNavigation(
                            continuingPastBoundary
                                ? direction < 0
                                    ? wordBank.at(-1)!
                                    : wordBank[0]
                                : direction < 0
                                    ? wordBank[0]
                                    : wordBank.at(-1)!,
                        );
                    }
                    return;
                }
                const board = boardRef.current;
                if (board && board.scrollHeight > board.clientHeight) {
                    event.preventDefault();
                    board.scrollBy({
                        top: event.key === "ArrowUp" ? -70 : 70,
                        behavior: "smooth",
                    });
                }
                return;
            }

            if (isWordBankNavigating && (event.key === "Backspace" || event.key === "Delete")) {
                event.preventDefault();
                removeActiveWordBankWord();
                return;
            }

            if (complete || event.metaKey || event.ctrlKey || event.altKey) return;

            if (/^[a-zA-Z]$/.test(event.key)) {
                event.preventDefault();
                enterLetter(event.key.toUpperCase());
            } else if (event.key === "Backspace" || event.key === "Delete") {
                event.preventDefault();
                deleteLetter();
            } else if (event.key === "Enter") {
                event.preventDefault();
                if (acceptWordBankSelection()) {
                    return;
                } else if (suggestionMode) {
                    fillSelectedSuggestion();
                } else {
                    submitGuess();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
        activeBankWord,
        activeModal,
        acceptWordBankSelection,
        bankBoundaryExitDirection,
        complete,
        deleteLetter,
        enterLetter,
        fillSelectedSuggestion,
        focusEntry,
        isWordBankNavigating,
        message,
        moveSuggestion,
        moveWordBankSelection,
        removeActiveWordBankWord,
        sendEntryToWordBank,
        suggestionMode,
        submitGuess,
        suggestions.length,
        wordBank,
        wordBankMode,
        startWordBankNavigation,
    ]);

    const pressLetter = (letter: string) => {
        if (!complete) enterLetter(letter);
    };

    const capitalise = (value: string) =>
        value
            .split(" ")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");

    function MenuLink({ href, label, modal }: menuLink) {
        return (
            <a
                href={href}
                onClick={(event) => {
                    event.preventDefault();
                    setActiveModal(modal);
                }}
            >
                {capitalise(label)}
            </a>
        );
    }

    // Since submitted words considers start word as one
    const currentSteps = submittedWords.length - 1;

    // states to track for game progresss: Actual submitted words, started typing a guess, entered words to word list
    const hasStartedPlaying = currentSteps > 0 || guess.length > 0 || wordBank.length > 0;

    const isNewUser = useMemo(
        // new user if user has both
        // (a) never completed a game
        // (b) not started their first game
        /*  Ensures users who start their first game and don't complete it on that day get a re-introduction on a new day,
            but also a user who has started their first game and refreshes the screen won't get the modal agan
        */
        () =>
            stepDistribution.every((row) => row.attempts === 0) && !hasStartedPlaying,
        [stepDistribution, submittedWords],
    );

    const showOnboarding =
        isNewUser
        && !onboardingDismissed
        && activeModal === null
        && hydratedDateKey === puzzle.dateKey; // ensures modal doesn't flash up on refresh, uses hydration logic.

    return (
        <main className={styles.shell}>
            <header className={styles.header}>
                <a className={styles.brand} href="#" aria-label="Middle home">
                    middle
                </a>
                <nav aria-label="Main navigation">
                    <MenuLink href="#how-to-play" label="How to Play" modal="how-to" />
                    <MenuLink href="#stats" label="Stats" modal="stats" />
                    <MenuLink href="#preferences" label="game modes" modal="preferences" />
                </nav>
            </header>

            <section
                className={`${styles.content}${showWordBankLayout ? ` ${styles.contentWithWordBank}` : ""}${isCollapsingWordBankLayout ? ` ${styles.contentWordBankCollapsed}` : ""}`}
                aria-label="Word ladder"
            >
                <div className={styles.wordPair}>
                    <div>
                        <p className={styles.wordLabel}>START</p>
                        <p className={styles.wordValue}>{puzzle.startWord}</p>
                    </div>
                    <div>
                        <p className={styles.wordLabel}>FINISH</p>
                        <p className={styles.wordValue}>{puzzle.finishWord}</p>
                    </div>
                </div>

                <div className={styles.boardFrame}>
                    <div
                        className={styles.board}
                        ref={boardRef}
                        onScroll={updateScrollIndicators}
                        onWheel={(event) => event.preventDefault()}
                        aria-label="Submitted words and current entry"
                    >
                        {submittedWords.map((word, index) => (
                            <WordRow
                                word={word}
                                submitted
                                winning={complete && index === submittedWords.length - 1}
                                finishWord={puzzle.finishWord}
                                key={`${index}-${word}`}
                            />
                        ))}
                        {!complete && (
                            <div
                                className={`${styles.entryFocusTarget}${entryShakeKey ? ` ${styles.shaking}` : ""}`}
                                key={`entry-${entryShakeKey}`}
                                onPointerCancel={cancelEntrySwipe}
                                onPointerDown={beginEntrySwipe}
                                onPointerUp={finishEntrySwipe}
                                ref={entryRef}
                                tabIndex={-1}
                            >
                                <WordRow
                                    word={guess}
                                    active={!isWordBankNavigating}
                                    finishWord={puzzle.finishWord}
                                />
                            </div>
                        )}
                    </div>
                    <div
                        className={`${styles.scrollFade} ${styles.scrollFadeTop}${hasHiddenAbove ? ` ${styles.scrollFadeVisible}` : ""}`}
                        aria-hidden="true"
                    />
                    <div
                        className={`${styles.scrollFade} ${styles.scrollFadeBottom}${hasHiddenBelow ? ` ${styles.scrollFadeVisible}` : ""}`}
                        aria-hidden="true"
                    />
                </div>

                {showWordBankLayout && (
                    <aside
                        className={`${styles.wordBank}${wordBankShakeKey ? ` ${styles.shaking}` : ""}`}
                        aria-label="Word Bank"
                        key={`word-bank-${wordBankShakeKey}`}
                    >
                        <img
                            alt=""
                            aria-hidden="true"
                            className={styles.wordBankDividerDesktop}
                            src="/assets/word-bank-divider-desktop.svg"
                        />
                        <img
                            alt=""
                            aria-hidden="true"
                            className={styles.wordBankDividerMobile}
                            src="/assets/word-bank-divider-mobile.svg"
                        />
                        <div
                            className={styles.wordBankList}
                            data-word-bank-list
                            onBlur={(event) => {
                                if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
                                if ((event.relatedTarget as HTMLElement | null)?.closest(`.${styles.keyboard}`))
                                    return;
                                setActiveBankWord("");
                                setIsWordBankNavigating(false);
                            }}
                        >
                            {wordBank.map((word) => (
                                <button
                                    aria-pressed={isWordBankNavigating && word === activeBankWord}
                                    className={`${styles.wordBankWord}${isWordBankNavigating && word === activeBankWord ? ` ${styles.activeWordBankWord}` : ""}${draggingBankWord === word ? ` ${styles.draggingWordBankWord}` : ""}`}
                                    data-word-bank-word={word}
                                    key={word}
                                    onFocus={() => {
                                        if (wordBankPointerWordRef.current !== word) startWordBankNavigation(word);
                                    }}
                                    onPointerCancel={cancelBankWordDrag}
                                    onPointerDown={(event) => beginBankWordDrag(event, word)}
                                    onPointerMove={updateBankWordDrag}
                                    onPointerUp={finishBankWordDrag}
                                    ref={(element) => {
                                        if (element) {
                                            wordBankButtonRefs.current.set(word, element);
                                        } else {
                                            wordBankButtonRefs.current.delete(word);
                                        }
                                    }}
                                    type="button"
                                >
                                    {word}
                                </button>
                            ))}
                        </div>
                    </aside>
                )}
            </section>

            {complete ? (
                <div className={`${styles.message} ${styles.successMessage}`} role="status">
                    {resultsLinkVisible ? (
                        <button
                            className={styles.resultsLink}
                            onClick={() => setPostGameOpen(true)}
                            type="button"
                        >
                            See Results
                        </button>
                    ) : congratsVisible ? (
                        "Congrats!"
                    ) : null}
                </div>
            ) : message ? (
                <div className={styles.message} role="status">
                    {message}
                </div>
            ) : suggestionMode ? (
                <div
                    aria-label="Word suggestions"
                    className={styles.suggestionArea}
                    onScroll={handleSuggestionScroll}
                    ref={suggestionAreaRef}
                    onWheel={(event) => {
                        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
                        event.currentTarget.scrollLeft += event.deltaY;
                    }}
                    role="listbox"
                >
                    {suggestions.map((word, index) => {
                        const isActive = word === selectedSuggestion;

                        return (
                            <button
                                aria-selected={isActive}
                                className={`${styles.suggestionOption}${isActive ? ` ${styles.activeSuggestion}` : ""}${draggingSuggestionWord === word ? ` ${styles.draggingSuggestion}` : ""}`}
                                key={word}
                                onClick={() => {
                                    if (suppressSuggestionClickRef.current === word) {
                                        suppressSuggestionClickRef.current = "";
                                        return;
                                    }
                                    if (isActive) {
                                        submitWord(word);
                                    } else {
                                        setSuggestionIndex(index);
                                    }
                                }}
                                onPointerCancel={cancelSuggestionDrag}
                                onPointerDown={(event) => beginSuggestionDrag(event, word)}
                                onPointerMove={updateSuggestionDrag}
                                onPointerUp={finishSuggestionDrag}
                                role="option"
                                type="button"
                            >
                                {word}
                            </button>
                        );
                    })}
                </div>
            ) : null}

            <section className={styles.keyboard} aria-label="On-screen keyboard">
                <div className={styles.keyRow}>
                    {KEY_ROWS[0].split("").map((letter) => (
                        <Key key={letter} onPress={() => pressLetter(letter)}>
                            {letter}
                        </Key>
                    ))}
                </div>
                <div className={`${styles.keyRow} ${styles.middleKeyRow}`}>
                    {KEY_ROWS[1].split("").map((letter) => (
                        <Key key={letter} onPress={() => pressLetter(letter)}>
                            {letter}
                        </Key>
                    ))}
                </div>
                <div className={styles.keyRow}>
                    <Key
                        wide
                        onPress={() => {
                            if (acceptWordBankSelection()) return;
                            if (suggestionMode) {
                                fillSelectedSuggestion();
                            } else {
                                submitGuess();
                            }
                        }}
                    >
                        Enter
                    </Key>
                    {KEY_ROWS[2].split("").map((letter) => (
                        <Key key={letter} onPress={() => pressLetter(letter)}>
                            {letter}
                        </Key>
                    ))}
                    <Key
                        wide
                        preserveFocus
                        onPress={() => {
                            if (!removeActiveWordBankWord()) deleteLetter();
                        }}
                        label="Delete letter"
                    >
                        Del
                    </Key>
                </div>
            </section>

            <footer>
                {formattedDate} | #{String(puzzle.puzzleNumber).padStart(3, "0")}
            </footer>

            {
                // Conditional display of How To Modal based on whether the user has completed a full game yet or not
                // Displays nothing for existing user. Displays onboarding for new user
                showOnboarding && <HowToPlayModal
                    onClose={() => setOnboardingDismissed(true)}
                    isOnboarding={true}
                    suggestionMode={suggestionMode}
                    wordBankMode={wordBankMode}
                    onEnableSuggestionMode={() => setModeThenClose("s")}
                    onEnableWordBankMode={() => setModeThenClose("w")}
                />
            }

            {activeModal === "how-to" && <HowToPlayModal
                onClose={() => setActiveModal(null)}
                isOnboarding={false}
                suggestionMode={suggestionMode}
                wordBankMode={wordBankMode}
                onEnableSuggestionMode={() => {
                    setSuggestionMode(true);
                    trackGameModeChange("suggestion", true, "how_to_play");
                }}
                onEnableWordBankMode={() => {
                    setWordBankMode(true);
                    trackGameModeChange("word_bank", true, "how_to_play");
                }}
            />}
            {activeModal && activeModal !== "how-to" && (
                <GameModal
                    distribution={stepDistribution}
                    name={activeModal}
                    onClose={() => setActiveModal(null)}
                    onSuggestionModeChange={() => {
                        trackGameModeChange("suggestion", !suggestionMode, "preferences");
                        setSuggestionMode((enabled) => !enabled);
                    }}
                    onWordBankModeChange={() => {
                        trackGameModeChange("word_bank", !wordBankMode, "preferences");
                        setWordBankMode((enabled) => !enabled);
                    }}
                    summary={statsSummary}
                    suggestionMode={suggestionMode}
                    wordBankMode={wordBankMode}
                    todayResult={postGameResult}
                    todayPuzzle={puzzle}
                    yesterdaySolution={yesterdayOptimalPath}
                />
            )}

            {postGameResult && postGameOpen && (
                <PostGameModal
                    distribution={stepDistribution}
                    footer={<StatsFooter result={postGameResult} />}
                    onClose={() => setPostGameOpen(false)}
                    result={postGameResult}
                    summary={statsSummary}
                    startWord={puzzle.startWord}
                    finishWord={puzzle.finishWord}
                    yesterdaySolution={yesterdayOptimalPath}
                />
            )}
        </main>
    );
}