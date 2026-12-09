import type { OptimalSolution } from "../constants/types";
import wordData from '../data/words-4.json'; // word source

function patternFor(word: string, index: number) {
    return `${word.slice(0, index)}*${word.slice(index + 1)}`;
}

/*
* Function guarantees
* (1) Both words are valid (appear in dictionary)
* (2) Both words are equal in length
*
* NB: dailyPuzzles.ts guarantees puzzle must be solvable
* */
export function findOptimalSolution(
    source: readonly string[],
    startWord: string,
    finishWord: string,
): OptimalSolution | null {

    const words = [
        ...new Set(
            source
                .map((word) => word.toUpperCase())
                .filter((word) => word.length === startWord.length),
        ),
    ];

    // Clean words to match upper case formatting of JSON word source
    const start = startWord.toUpperCase();
    const finish = finishWord.toUpperCase();

    // If start or finish word are not in the valid word list, return null
    if (!words.includes(start) || !words.includes(finish)) {
        console.log("Start word", start, "or finish word", finish, "not in word list")
        return null;
    }

    // patterns dictionary maps word patterns with neighbours. Eg: *OLD -> COLD, GOLD, etc
    const patterns = new Map<string, string[]>();

    for (const word of words) {
        for (let index = 0; index < word.length; index += 1) {
            const pattern = patternFor(word, index);
            patterns.set(pattern, [...(patterns.get(pattern) ?? []), word]);
        }
    }

    // BFS. Breadth-first ensures first solution is optimal (shortest path)
    // pending = search queue
    const pending = [start];
    // previous = tracks current path so far. Allows solution reconstruction upon BFS completion
    const previous = new Map<string, string | null>([[start, null]]);

    while (pending.length > 0) {
        const current = pending.shift(); // pop from array
        if (!current) break;

        if (current === finish) {
            const path: string[] = [];
            let word: string | null = current;
            while (word) {
                path.push(word);
                word = previous.get(word) ?? null;
            }
            path.reverse();
            return { guesses: path.length - 1, words: path };
        }

        for (let index = 0; index < current.length; index += 1) {
            for (const neighbor of patterns.get(patternFor(current, index)) ?? []) {
                if (!previous.has(neighbor)) {
                    previous.set(neighbor, current);
                    pending.push(neighbor);
                }
            }
        }
    }

    return null;
}

// DISPLAY FUNCTION
type optimalSolutionError = string;
type optimalSolutionDisplay = [numberMessage: string, path: string] | optimalSolutionError

export function DisplayOptimalSolution(
    startWord: string, finishWord:string
): optimalSolutionDisplay {
    let solutionResult = findOptimalSolution(wordData.words, startWord.toUpperCase(), finishWord.toUpperCase());

    // Words not in source
    if (!wordData.words.includes(startWord.toUpperCase()) || !wordData.words.includes(finishWord.toUpperCase())) {
        return "Start word not in word list" as optimalSolutionError
    }

    if (!wordData.words.includes(startWord.toUpperCase()) || !wordData.words.includes(finishWord.toUpperCase())) {
        return "Finish word not in word list" as optimalSolutionError
    }

    // No possible solution
    if (!solutionResult) {
        return "No Possible Solution" as optimalSolutionError;
    }

    // There exists a solution. We break it down
    const stepsCount = solutionResult.guesses;
    const solutionPath = solutionResult.words;

    // First Part of Display
    let solutionMessage = "The optimal solution was " + stepsCount + " steps:"

    // Construct String Path
    let printedSolutionPath = solutionPath[0];
    for (let i = 1; i <= stepsCount; i++) {
        printedSolutionPath += " -> " + solutionPath[i];
    }

    return [solutionMessage, printedSolutionPath] as optimalSolutionDisplay;
}

// Testing Suite
// console.log(DisplayOptimalSolution("ABCD", "EFGH"))
// // Expect start word not in set
//
// console.log(DisplayOptimalSolution("TEST", "EFGH"))
// // Expect finish word not in set
//
// console.log(DisplayOptimalSolution("play", "play"))
// // Expect 0 steps, PLAY
//
// console.log(DisplayOptimalSolution("TEST", "MESS"))
// // Expect 3 steps, TEST -> JEST -> JESS -> MESS
//
// console.log(DisplayOptimalSolution("BUOY", "DRIP"))
// // Expect 8 steps, BUOY -> BUSY -> BUST -> BAST -> BAIT -> GAIT -> GRIT -> GRIP -> DRIP
//
console.log(DisplayOptimalSolution("NEON", "TIPS"));

console.log(patternFor("NEON", 0));
console.log(patternFor("NEON", 3));

console.log([100,2,3,4].shift());
// // Expect No Solution
