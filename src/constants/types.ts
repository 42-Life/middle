export type OptimalSolution = {
    guesses: number;
    words: string[];
};

export type GameResult = {
    puzzleNumber: number;
    dateKey: string;
    startWord: string;
    finishWord: string;
    guesses: number;
    optimalGuesses: number;
    extraSteps: number;
    completedAt: string;
    words: string[];
    suggestionMode: boolean;
};

export type ModalName = "how-to" | "stats" | "privacy" | "preferences" | "about";

export type menuLink = {
    href: string;
    label: string;
    modal: ModalName;
};

export type StepDistributionRow = {
    key: string;
    label: string;
    additionalSteps: number | "over-5";
    attempts: number;
};

export type GameStatsSummary = {
    wins: number;
    winRate: number;
    currentStreak: number;
    longestStreak: number;
    averageExtraSteps: number;
};

export type StoredGameStats = {
    version: 1;
    results: GameResult[];
};

export type StoredGameProgress = {
    version: 1;
    dateKey: string;
    submittedWords: string[];
    guess: string;
    wordBank: string[];
};
