/*
*  Key functions for logging puzzle completion metrics on a high level
*  Re-usable, to implement in App.tsx.
*  Uses PostHog
* */

// IMPORTS
import posthog from "./posthog";

// TYPES
type PuzzleProperties = {
    puzzle_number: number;
    puzzle_date: string;
    suggestion_mode?: boolean;
    word_bank_mode?: boolean;
    guesses?: number;
    extra_steps?: number;
}

export type SolutionBucket = "optimal" | "+1" | "+2" | "+3" | "+4" | "+5" | ">5";

// FUNCTIONS
// Track when a user has started a puzzle
export function trackPuzzleStarted(puzzleProps: PuzzleProperties) {
    posthog.capture("puzzle_started", puzzleProps);
}

// Track every valid word submitted. Gives the path to completion
export function trackPuzzleStep(puzzleProps: PuzzleProperties & {step_number: number}) {
    posthog.capture("puzzle_step", puzzleProps);
}

// Track a successfully completed puzzle
export function trackPuzzleCompleted(puzzleProps: PuzzleProperties & {
    optimal_guesses: number;
    solution_bucket: SolutionBucket;
}) {
    posthog.capture("puzzle_completed", puzzleProps);
}

// Track shares
export function trackPuzzleCopyShared(puzzleProps: PuzzleProperties) {
    posthog.capture("results_copied", puzzleProps);
}