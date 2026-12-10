/**
 * HowToPlayModal: the tabbed "How To Play" screen.
 *
 * A pill-shaped selector at the bottom switches between three explanations
 * (Suggestion / Standard / Word Bank). The selected pill slides between
 * positions, and the panel above it changes to match.
 *
 * It re-uses your existing modal classes (modalLayer, modalPanel, ...) for the
 * dark backdrop, the panel and the title, and adds a few of its own, which live
 * in HowToPlayModal.css.
 */

import { useRef, useState, type KeyboardEvent } from "react";
import { styles } from "../constants/styles";
import "./HowToPlayModal.css";

// ---------- The three tabs ----------

type TabId = "suggestion" | "standard" | "wordbank";

// Order here = order of the buttons, left to right.
const TABS: readonly { id: TabId; label: string }[] = [
    { id: "suggestion", label: "Suggestion" },
    { id: "standard", label: "Standard" },
    { id: "wordbank", label: "Word Bank" },
];

// ---------- Example boards ----------
// Each row is the letters in that row, plus which positions are green (the
// letter is in the same place as in the finish word, DONE). Fewer than four
// letters, or an empty string, leaves blank boxes.

interface ExampleRow {
    letters: string;
    greens?: readonly number[];
}

const GAME_TO_DAME: readonly ExampleRow[] = [
    { letters: "GAME", greens: [3] },
    { letters: "DAME", greens: [0, 3] },
];

const STANDARD_ROWS: readonly ExampleRow[] = [
    ...GAME_TO_DAME,
    { letters: "DANE", greens: [0, 2, 3] },
    { letters: "DONE", greens: [0, 1, 2, 3] },
];

// The last row is being typed ("D"), so it is not green yet.
const SUGGESTION_ROWS: readonly ExampleRow[] = [
    ...GAME_TO_DAME,
    { letters: "DANE", greens: [0, 2, 3] },
    { letters: "D" },
];

const WORD_BANK_ROWS: readonly ExampleRow[] = [...GAME_TO_DAME, { letters: "" }, { letters: "" }];

const SUGGESTION_OPTIONS = ["DARE", "DATE", "DAZE"];
const SUGGESTION_ACTIVE = "DATE";

const BANK_WORDS = ["DANE", "DIME", "DOME", "DINE", "DONE"];
const BANK_ACTIVE = "DOME";

// ---------- Small building blocks ----------

function ExampleBoard({ rows, label }: { rows: readonly ExampleRow[]; label: string }) {
    return (
        // The board is a picture to a screen reader user, described by `label`.
        <div className="howto-grid" role="img" aria-label={label}>
            {/* flatMap turns 4 rows of 4 letters into one flat list of 16 boxes */}
            {rows.flatMap((row, rowIndex) =>
                Array.from({ length: 4 }, (_, columnIndex) => {
                    const letter = row.letters[columnIndex] ?? "";
                    const isGreen = row.greens?.includes(columnIndex) ?? false;
                    const className = [
                        "howto-tile",
                        isGreen ? "howto-tile--match" : "",
                        letter === "" ? "howto-tile--empty" : "",
                    ]
                        .filter(Boolean)
                        .join(" ");

                    return (
                        <div className={className} key={`${rowIndex}-${columnIndex}`}>
                            {letter}
                        </div>
                    );
                }),
            )}
        </div>
    );
}

function Copy({
                  title,
                  paragraphs,
                  className = "",
              }: {
    title: string;
    paragraphs: readonly string[];
    className?: string;
}) {
    return (
        <div className={`howto-copy ${className}`.trim()}>
            <h3 className="howto-copy__title">{title}</h3>
            {paragraphs.map((text) => (
                <p className="howto-copy__text" key={text}>
                    {text}
                </p>
            ))}
        </div>
    );
}

// ---------- One panel per tab ----------

function StandardPanel() {
    return (
        <>
            <div className="howto-illustration">
                <ExampleBoard
                    label="Example: GAME, DAME, DANE, DONE. Letters in the right place are green."
                    rows={STANDARD_ROWS}
                />
            </div>
            <Copy
                title="The Basics"
                paragraphs={[
                    // "Get from the Start Word to the Finish Word in as few steps as possible, changing only one letter at a time.",
                    // "New Start and Finish words are chosen randomly every day. Some days will be more difficult than others.",
                    // "A letter in its correct place turns green. Get all four green to win. Good Luck!",
                    // "Suggestion and Word Bank modes add helpers to the game. Check them out!",
                    "Change one letter at a time to get from the Start Word to the Finish Word.",
                    "Try to use as few steps as possible. Good luck!",
                    "Want extra help? Try the Suggestion and Word Bank modes.",
                ]}
            />
        </>
    );
}

function SuggestionPanel() {
    return (
        <>
            <div className="howto-illustration howto-illustration--stacked">
                <ExampleBoard
                    label="Example board with the word D being typed, and suggestions DARE, DATE and DAZE."
                    rows={SUGGESTION_ROWS}
                />
                <div aria-hidden="true" className="howto-suggestions">
                    {SUGGESTION_OPTIONS.map((word) => (
                        <span
                            className={`howto-suggestion${word === SUGGESTION_ACTIVE ? " howto-suggestion--active" : ""}`}
                            key={word}
                        >
                            {word}
                        </span>
                    ))}
                </div>
            </div>
            <Copy
                className={"howto-copy--touch"}
                title="Suggestion Mode"
                paragraphs={[
                    // "Scroll left and right to see the next possible word options, sorted alphabetically.",
                    // "Options update based on what you type into the Word Boxes.",
                    // "Suggestion Mode and Word Bank Mode can be used together.",
                    "See every word you could play next.",
                    "Swipe to browse. Tap a word to enter it.",
                    "Typing narrows the suggestions list.",
                    "Suggestion and Word Bank modes can be used together!",
                ]}
            />
            <Copy
                className={"howto-copy--keys"}
                title="Suggestion Mode"
                paragraphs={[
                    // "Scroll left and right to see the next possible word options, sorted alphabetically.",
                    // "Options update based on what you type into the Word Boxes.",
                    // "Suggestion Mode and Word Bank Mode can be used together.",
                    "See every word you could play next.",
                    "Browse with ← →. Enter once to select the word. Enter again to submit it.",
                    "Typing narrows the suggestions list.",
                    "Suggestion and Word Bank modes can be used together!",
                ]}
            />
        </>
    );
}

function WordBankPanel() {
    const intro =
        // "Add up to 8 words to your Word Bank to use later, or plan your steps. Only valid words can be added.";
        "Save up to 8 words to plan your steps!"

    return (
        <>
            <div className="howto-illustration howto-illustration--bank">
                <ExampleBoard
                    label="Example board with two words entered, next to a Word Bank holding DANE, DIME, DOME, DINE and DONE."
                    rows={WORD_BANK_ROWS}
                />
                <div aria-hidden="true" className="howto-bank">
                    <span className="howto-bank__divider" />
                    <div className="howto-bank__list">
                        {BANK_WORDS.map((word) => (
                            <span
                                className={`howto-bank__word${word === BANK_ACTIVE ? " howto-bank__word--active" : ""}`}
                                key={word}
                            >
                                {word}
                            </span>
                        ))}
                    </div>
                </div>
            </div>

            {/* Two versions of the instructions: gestures for touch screens,
                keys for devices with a mouse. The CSS shows only one of them. */}
            <Copy
                className="howto-copy--touch"
                title="Word Bank Mode"
                paragraphs={[
                    intro,
                    // "Swipe right to move a word into the Word Bank. Swipe left to put it back.",
                    // "Tap a word in the Bank to enter it.",
                    // "Drag words to re-order the Word Bank.",
                    // "Drag a word out of the Word Bank area to delete a saved Word Bank word.",
                    "Swipe right to save a typed out word.",
                    "Tap a saved word to select it. Tap again to play it.",
                    "Swipe a saved word to remove it from the Word Bank."
                ]}
            />
            <Copy
                className="howto-copy--keys"
                title="Word Bank Mode"
                paragraphs={[
                    intro,
                    // "→ : Add a typed word to the Bank. You can also drag words into the Bank.",
                    // "← : Return a Word Bank word to the typing Word Boxes.",
                    // "↑↓ : Scroll the Word Bank words. Scrolling past the Bank returns focus to the Word Boxes for typing words.",
                    // "Del: Delete a saved Word Bank word.",
                    "→ : Add a typed word to the Bank.",
                    "↑ ↓ : Browse your Word Bank.",
                    "Enter/← : Pick a saved word to play.",
                    "Del deletes the highlighted word.",
                    //     Enter again to submit."
                    //     Scroll past the Bank to type words directly."
                ]}
            />
        </>
    );
}

// ---------- The modal ----------

type HowToPlayModalProps = {
    onClose: () => void;
    isOnboarding: boolean;
    suggestionMode: boolean; wordBankMode: boolean;
    onEnableSuggestionMode: () => void; onEnableWordBankMode: () => void;
}

export function HowToPlayModal({onClose, isOnboarding,
                                    // TODO: Uncomment when fixing CTA buttons in HTP modal
                                   // suggestionMode, wordBankMode, onEnableWordBankMode, onEnableSuggestionMode
} : HowToPlayModalProps ) {
    const [tab, setTab] = useState<TabId>("standard");
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const activeIndex = TABS.findIndex((candidate) => candidate.id === tab);

    // Call to action under each tab. If mode already turned on, that state is shown.
    // TODO: Uncomment when start playing button is logically fixed and styled
    // const actions:Record<TabId, {label: string; onClick: () => void; disabled: boolean}> = {
    //     standard: {
    //         label: "Play Middle",
    //         onClick: onClose,
    //         disabled: false
    //     },
    //     suggestion: {
    //         label: suggestionMode ? "Play with Suggestions" : "Turn on Suggestions",
    //         onClick: suggestionMode ? onClose : onEnableSuggestionMode,
    //         disabled: suggestionMode,
    //     },
    //     wordbank: {
    //         label: suggestionMode ? "Play with Word Bank" : "Turn on Word Bank",
    //         onClick: wordBankMode ? onClose : onEnableWordBankMode,
    //         disabled: wordBankMode,
    //     },
    // };
    // const action = actions[tab];

    // Keyboard support for the selector: arrow keys move between tabs,
    // Home/End jump to the first/last.
    function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        let next = activeIndex;
        if (event.key === "ArrowRight") next = (activeIndex + 1) % TABS.length;
        else if (event.key === "ArrowLeft") next = (activeIndex - 1 + TABS.length) % TABS.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = TABS.length - 1;
        else return;

        event.preventDefault();
        setTab(TABS[next].id);
        tabRefs.current[next]?.focus();
    }

    const panels: Record<TabId, React.ReactNode> = {
        standard: <StandardPanel />,
        suggestion: <SuggestionPanel />,
        wordbank: <WordBankPanel />,
    };

    return (
        // Clicking the dark backdrop closes the modal; clicks inside the panel don't.
        <div className={styles.modalLayer} onMouseDown={onClose}>
            <section
                aria-labelledby="how-to-title"
                aria-modal="true"
                className={`${styles.modalPanel} ${styles.modalPanelHowTo}`}
                onMouseDown={(event) => event.stopPropagation()}
                role="dialog"
            >
                <header className={styles.modalHeader}>
                    <h2 className={styles.modalTitle} id="how-to-title">
                        { isOnboarding ? "Welcome to Middle" : "How to Play"}
                    </h2>
                </header>

                <div className="howto-body">
                    {/* `key={tab}` makes React build a fresh panel on each switch,
                        which replays the small fade-in. */}
                    <div
                        aria-labelledby={`howto-tab-${tab}`}
                        className={`howto-panel howto-panel--${tab}`}
                        id={`howto-panel-${tab}`}
                        key={tab}
                        role="tabpanel"
                        tabIndex={0}
                    >
                        {panels[tab]}
                    </div>

                    {/* TODO: Implement CTA. Need to fix close onboarding logic & button label change. Also needs improved styling*/}
                    {/*/!* CTA *!/*/}
                    {/*<div className="howto-action">*/}
                    {/*    <button*/}
                    {/*        className={styles.modalButton}*/}
                    {/*        disabled={action.disabled}*/}
                    {/*        onClick={action.onClick}*/}
                    {/*        type="button"*/}
                    {/*    >*/}
                    {/*        {action.label}*/}
                    {/*    </button>*/}
                    {/*</div>*/}
                </div>

                {/* The sliding selector. --howto-tab-index (0, 1 or 2) tells the
                    green pill how far to slide: see .howto-switch__thumb in the CSS. */}
                <div
                    aria-label="Game mode"
                    className="howto-switch"
                    onKeyDown={handleTabKeyDown}
                    role="tablist"
                    style={{ "--howto-tab-index": activeIndex } as React.CSSProperties}
                >
                    <span aria-hidden="true" className="howto-switch__thumb" />
                    {TABS.map((candidate, index) => {
                        const selected = candidate.id === tab;
                        return (
                            <button
                                aria-controls={`howto-panel-${candidate.id}`}
                                aria-selected={selected}
                                className="howto-switch__tab"
                                id={`howto-tab-${candidate.id}`}
                                key={candidate.id}
                                onClick={() => setTab(candidate.id)}
                                ref={(element) => {
                                    tabRefs.current[index] = element;
                                }}
                                role="tab"
                                // Only the selected tab is in the Tab-key order; arrows move between them.
                                tabIndex={selected ? 0 : -1}
                                type="button"
                            >
                                {candidate.label}
                            </button>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}