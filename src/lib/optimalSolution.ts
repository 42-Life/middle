import type { OptimalSolution } from "../constants/types";

function patternFor(word: string, index: number) {
    return `${word.slice(0, index)}*${word.slice(index + 1)}`;
}

export function findOptimalSolution(
    source: readonly string[],
    startWord: string,
    finishWord: string,
): OptimalSolution | null {
    const words = [
        ...new Set(
            [...source, startWord, finishWord]
                .map((word) => word.toUpperCase())
                .filter((word) => word.length === startWord.length),
        ),
    ];
    const patterns = new Map<string, string[]>();

    for (const word of words) {
        for (let index = 0; index < word.length; index += 1) {
            const pattern = patternFor(word, index);
            patterns.set(pattern, [...(patterns.get(pattern) ?? []), word]);
        }
    }

    const pending = [startWord];
    const previous = new Map<string, string | null>([[startWord, null]]);

    while (pending.length > 0) {
        const current = pending.shift();
        if (!current) break;

        if (current === finishWord) {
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
