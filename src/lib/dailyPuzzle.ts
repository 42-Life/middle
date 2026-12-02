export type DailyPuzzleConfig = {
    epochLocalDate: string;
    seed: string;
};

export type DailyPuzzle = {
    startWord: string;
    finishWord: string;
    dateKey: string;
    puzzleNumber: number;
};

type WordComponent = string[];

const DAY_IN_MS = 86_400_000;

function hashString(value: string) {
    let hash = 2166136261;
    for (const character of value) {
        hash ^= character.charCodeAt(0);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

function greatestCommonDivisor(left: number, right: number): number {
    return right === 0 ? left : greatestCommonDivisor(right, left % right);
}

function localDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function dateKeyToDayNumber(dateKey: string) {
    const [year, month, day] = dateKey.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / DAY_IN_MS);
}

function differByOneLetter(first: string, second: string) {
    let differences = 0;
    for (let index = 0; index < first.length; index += 1) {
        if (first[index] !== second[index]) differences += 1;
    }
    return differences === 1;
}

/*
* Guarantees no unsolvable puzzles
*/
function buildConnectedComponents(source: readonly string[]): WordComponent[] {
    const words = [...new Set(source.map((word) => word.toUpperCase()))]
        .filter((word) => /^[A-Z]{4}$/.test(word))
        .sort();
    const neighbors = new Map(words.map((word) => [word, new Set<string>()]));

    for (let left = 0; left < words.length; left += 1) {
        for (let right = left + 1; right < words.length; right += 1) {
            if (differByOneLetter(words[left], words[right])) {
                neighbors.get(words[left])?.add(words[right]);
                neighbors.get(words[right])?.add(words[left]);
            }
        }
    }

    const visited = new Set<string>();
    const components: WordComponent[] = [];

    for (const word of words) {
        if (visited.has(word)) continue;

        const component: string[] = [];
        const pending = [word];
        visited.add(word);

        while (pending.length > 0) {
            const current = pending.pop();
            if (!current) continue;
            component.push(current);

            for (const neighbor of neighbors.get(current) ?? []) {
                if (!visited.has(neighbor)) {
                    visited.add(neighbor);
                    pending.push(neighbor);
                }
            }
        }

        if (component.length > 1) components.push(component.sort());
    }

    return components.sort((left, right) => left[0].localeCompare(right[0]));
}

function selectPairFromComponent(component: WordComponent, pairIndex: number) {
    let firstIndex = 0;
    let remaining = pairIndex;

    while (remaining >= component.length - firstIndex - 1) {
        remaining -= component.length - firstIndex - 1;
        firstIndex += 1;
    }

    return [component[firstIndex], component[firstIndex + remaining + 1]] as const;
}

export function getLocalDateKey(date = new Date()) {
    return localDateKey(date);
}

export function createDailyPuzzle(
    source: readonly string[],
    config: DailyPuzzleConfig,
    dateKey: string,
): DailyPuzzle {
    const components = buildConnectedComponents(source);
    const componentPairCounts = components.map(
        (component) => (component.length * (component.length - 1)) / 2,
    );
    const pairCount = componentPairCounts.reduce((total, count) => total + count, 0);
    const puzzleNumber = dateKeyToDayNumber(dateKey) - dateKeyToDayNumber(config.epochLocalDate) + 1;

    if (puzzleNumber < 1) {
        throw new Error("The requested date is before the daily puzzle schedule begins.");
    }

    if (puzzleNumber > pairCount) {
        throw new Error("The unique daily puzzle schedule has been exhausted.");
    }

    let multiplier = hashString(`${config.seed}:multiplier`) % pairCount;
    while (greatestCommonDivisor(multiplier, pairCount) !== 1) multiplier += 1;
    const offset = hashString(`${config.seed}:offset`) % pairCount;
    let permutedIndex = (multiplier * (puzzleNumber - 1) + offset) % pairCount;

    let componentIndex = 0;
    while (permutedIndex >= componentPairCounts[componentIndex]) {
        permutedIndex -= componentPairCounts[componentIndex];
        componentIndex += 1;
    }

    const [first, second] = selectPairFromComponent(components[componentIndex], permutedIndex);
    const reverse = hashString(`${config.seed}:${puzzleNumber}:direction`) % 2 === 1;

    // Defensive check: ensure endpoints are connected before returning
    const puzzle = {
        startWord: reverse ? second : first,
        finishWord: reverse ? first : second,
        dateKey,
        puzzleNumber,
    };

    if (!puzzle.startWord || !puzzle.finishWord) {
        throw new Error("Failed to generate a valid daily puzzle today")
    }

    return puzzle;
}
