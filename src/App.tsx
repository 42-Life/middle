import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PostGameModal } from "./components/PostGameModal";
import { StatsDistributionTable } from "./components/StatsDistributionTable";
import { styles } from "./constants/styles";
import type { GameResult } from "./constants/types";
import type { DailyPuzzleConfig } from "./lib/dailyPuzzle";
import { buildStepDistribution, loadGameResults, recordGameResult } from "./lib/gameStats";
import { findOptimalSolution } from "./lib/optimalSolution";
import { useDailyPuzzle } from "./lib/useDailyPuzzle";

const KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];

type ModalName = "how-to" | "stats" | "privacy" | "preferences" | "about";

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
    preferences: "Preferences",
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

function GameModal({
                       name,
                       onClose,
                       darkModeSelected,
                       onDarkModeChange,
                       suggestionMode,
                       onSuggestionModeChange,
                       distribution,
                       completedGames,
                   }: {
    name: ModalName;
    onClose: () => void;
    darkModeSelected: boolean;
    onDarkModeChange: () => void;
    suggestionMode: boolean;
    onSuggestionModeChange: () => void;
    distribution: ReturnType<typeof buildStepDistribution>;
    completedGames: number;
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
                <header className={styles.modalHeader}>
                    <h2 className={styles.modalTitle} id="game-modal-title">
                        {modalTitles[name]}
                    </h2>
                    <p className={styles.modalBrand}>middle</p>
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
                            <p>Get from the start word to the finish word</p>
                            <p>in as few steps as possible.</p>
                        </div>
                        <div className={styles.modalSection}>
                            <strong>The caveat</strong>
                            <p>You can only change one letter at a time.</p>
                            <p>Each word must be exactly one letter different</p>
                            <p>from the previous word.</p>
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
                                Middle keeps your game progress and puzzle statistics on this device. No personal
                                information is required to play.
                            </p>
                        </div>
                        <div className={styles.modalSection}>
                            <strong>Game data</strong>
                            <p>Clearing your browser data may also clear your saved results and statistics.</p>
                        </div>
                    </div>
                )}

                {name === "stats" && (
                    <div className={styles.modalStats}>
                        <p>
                            Completed puzzles: <strong>{completedGames}</strong>
                        </p>
                        <StatsDistributionTable distribution={distribution} />
                    </div>
                )}

                {name === "preferences" && (
                    <div className={styles.preferences}>
                        <div className={styles.preferenceRow}>
                            <div className={styles.preferenceText}>
                                <strong className={styles.preferenceLabel}>Dark mode</strong>
                                <span className={styles.preferenceHint}>Light / dark appearance</span>
                            </div>
                            <PreferenceSwitch
                                checked={darkModeSelected}
                                label="Dark mode"
                                onChange={onDarkModeChange}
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
             }: {
    children: React.ReactNode;
    onPress: () => void;
    wide?: boolean;
    label?: string;
}) {
    return (
        <button
            className={`${styles.key}${wide ? ` ${styles.wideKey}` : ""}`}
            type="button"
            onClick={onPress}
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
    const [darkModeSelected, setDarkModeSelected] = useState(true);
    const [suggestionMode, setSuggestionMode] = useState(true);
    const [suggestionIndex, setSuggestionIndex] = useState(0);
    const [gameResults, setGameResults] = useState(loadGameResults);
    const [postGameResult, setPostGameResult] = useState<GameResult | null>(null);
    const boardRef = useRef<HTMLDivElement>(null);
    const suggestionAreaRef = useRef<HTMLDivElement>(null);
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

    useEffect(() => {
        setSubmittedWords([puzzle.startWord]);
        setGuess("");
        setMessage("");
        setComplete(false);
        setHasHiddenAbove(false);
        setHasHiddenBelow(false);
        setSuggestionIndex(0);
        setPostGameResult(null);
    }, [puzzle.dateKey, puzzle.startWord]);

    useEffect(() => {
        setSuggestionIndex(suggestions.length > 2 ? 1 : 0);
    }, [guess, previousWord, suggestions.length]);

    useEffect(() => {
        const area = suggestionAreaRef.current;
        const activeOption = area?.querySelector<HTMLElement>('[aria-selected="true"]');
        if (!area || !activeOption) return;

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
        setGuess((current) => (current.length < 4 ? `${current}${letter}` : current));
    }, []);

    const deleteLetter = useCallback(() => {
        setMessage("");
        setGuess((current) => current.slice(0, -1));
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

            const completedWords = [...submittedWords, word];
            setSubmittedWords(completedWords);
            setGuess("");
            setMessage("");

            if (word === puzzle.finishWord) {
                const guesses = completedWords.length - 1;
                const optimalGuesses = optimalSolution?.guesses ?? guesses;
                const result: GameResult = {
                    puzzleNumber: puzzle.puzzleNumber,
                    dateKey: puzzle.dateKey,
                    startWord: puzzle.startWord,
                    finishWord: puzzle.finishWord,
                    guesses,
                    optimalGuesses,
                    extraSteps: Math.max(0, guesses - optimalGuesses),
                    completedAt: new Date().toISOString(),
                    words: completedWords,
                    suggestionMode,
                };

                const updatedResults = recordGameResult(result);
                setGameResults(updatedResults);
                setPostGameResult(result);
                setComplete(true);
            }
        },
        [
            optimalSolution?.guesses,
            previousWord,
            puzzle.dateKey,
            puzzle.finishWord,
            puzzle.puzzleNumber,
            puzzle.startWord,
            submittedWords,
            suggestionMode,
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
            setSuggestionIndex((current) =>
                Math.max(0, Math.min(current + direction, suggestions.length - 1)),
            );
        },
        [suggestions.length],
    );

    useEffect(() => {
        const board = boardRef.current;
        if (!board) return;

        board.scrollTop = board.scrollHeight;
        updateScrollIndicators();
    }, [complete, submittedWords, updateScrollIndicators]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (activeModal) {
                if (event.key === "Escape") setActiveModal(null);
                return;
            }

            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                if (suggestionMode && !complete && !message && suggestions.length) {
                    event.preventDefault();
                    moveSuggestion(event.key === "ArrowLeft" ? -1 : 1);
                }
                return;
            }

            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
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

            if (complete || event.metaKey || event.ctrlKey || event.altKey) return;

            if (/^[a-zA-Z]$/.test(event.key)) {
                event.preventDefault();
                enterLetter(event.key.toUpperCase());
            } else if (event.key === "Backspace" || event.key === "Delete") {
                event.preventDefault();
                deleteLetter();
            } else if (event.key === "Enter") {
                event.preventDefault();
                if (suggestionMode) {
                    fillSelectedSuggestion();
                } else {
                    submitGuess();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
        activeModal,
        complete,
        deleteLetter,
        enterLetter,
        fillSelectedSuggestion,
        message,
        moveSuggestion,
        suggestionMode,
        submitGuess,
        suggestions.length,
    ]);

    const pressLetter = (letter: string) => {
        if (!complete) enterLetter(letter);
    };

    return (
        <main className={styles.shell}>
            <header className={styles.header}>
                <a className={styles.brand} href="#" aria-label="Middle home">
                    middle
                </a>
                <nav aria-label="Main navigation">
                    <a
                        href="#how-to-play"
                        onClick={(event) => {
                            event.preventDefault();
                            setActiveModal("how-to");
                        }}
                    >
                        How to Play
                    </a>
                    <a
                        href="#stats"
                        onClick={(event) => {
                            event.preventDefault();
                            setActiveModal("stats");
                        }}
                    >
                        Stats
                    </a>
                    <a
                        href="#privacy"
                        onClick={(event) => {
                            event.preventDefault();
                            setActiveModal("privacy");
                        }}
                    >
                        Privacy
                    </a>
                    <a
                        href="#preferences"
                        onClick={(event) => {
                            event.preventDefault();
                            setActiveModal("preferences");
                        }}
                    >
                        Preferences
                    </a>
                    <a
                        href="#about"
                        onClick={(event) => {
                            event.preventDefault();
                            setActiveModal("about");
                        }}
                    >
                        About
                    </a>
                </nav>
            </header>

            <section className={styles.content} aria-label="Word ladder">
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
                        {!complete && <WordRow word={guess} active finishWord={puzzle.finishWord} />}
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
            </section>

            {complete || message ? (
                <div
                    className={`${styles.message}${complete ? ` ${styles.successMessage}` : ""}`}
                    role="status"
                >
                    {complete ? "Congrats!" : message}
                </div>
            ) : suggestionMode ? (
                <div
                    aria-label="Word suggestions"
                    className={styles.suggestionArea}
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
                                className={`${styles.suggestionOption}${isActive ? ` ${styles.activeSuggestion}` : ""}`}
                                key={word}
                                onClick={() => {
                                    if (isActive) {
                                        submitWord(word);
                                    } else {
                                        setSuggestionIndex(index);
                                    }
                                }}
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
                    <Key wide onPress={suggestionMode ? fillSelectedSuggestion : submitGuess}>
                        Enter
                    </Key>
                    {KEY_ROWS[2].split("").map((letter) => (
                        <Key key={letter} onPress={() => pressLetter(letter)}>
                            {letter}
                        </Key>
                    ))}
                    <Key wide onPress={deleteLetter} label="Delete letter">
                        Del
                    </Key>
                </div>
            </section>

            <footer>
                {formattedDate} | #{String(puzzle.puzzleNumber).padStart(3, "0")}
            </footer>

            {activeModal && (
                <GameModal
                    completedGames={gameResults.length}
                    darkModeSelected={darkModeSelected}
                    distribution={stepDistribution}
                    name={activeModal}
                    onClose={() => setActiveModal(null)}
                    onDarkModeChange={() => setDarkModeSelected((selected) => !selected)}
                    onSuggestionModeChange={() => setSuggestionMode((enabled) => !enabled)}
                    suggestionMode={suggestionMode}
                />
            )}
            {postGameResult && (
                <PostGameModal
                    darkMode={darkModeSelected}
                    distribution={stepDistribution}
                    onClose={() => setPostGameResult(null)}
                    result={postGameResult}
                />
            )}
        </main>
    );
}
