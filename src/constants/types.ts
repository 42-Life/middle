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

export type StepDistributionRow = {
    key: string;
    label: string;
    additionalSteps: number | "5+";
    attempts: number;
};

export type StoredGameStats = {
    version: 1;
    results: GameResult[];
};
