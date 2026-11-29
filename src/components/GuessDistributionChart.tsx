import { styles } from "../constants/styles";
import type { StepDistributionRow } from "../constants/types";

export function GuessDistributionChart({
                                           distribution,
                                           highlightedExtraSteps,
                                       }: {
    distribution: readonly StepDistributionRow[];
    highlightedExtraSteps?: number;
}) {
    const maximum = Math.max(1, ...distribution.map((row) => row.attempts));

    return (
        <div className={styles.distributionChart} aria-label="Guesses above optimal distribution">
            {distribution.map((row) => {
                const isHighlighted =
                    highlightedExtraSteps !== undefined &&
                    (row.additionalSteps === highlightedExtraSteps ||
                        (row.additionalSteps === "over-5" && highlightedExtraSteps > 5));
                const height = row.attempts === 0 ? 26 : 26 + (row.attempts / maximum) * 79;

                return (
                    <div className={styles.distributionColumn} key={row.key}>
                        <div
                            className={`${styles.distributionBar}${isHighlighted ? ` ${styles.distributionBarActive}` : ""}`}
                            style={{ height }}
                        >
                            <span>{row.attempts}</span>
                        </div>
                        <span className={styles.distributionLabel}>{row.label}</span>
                    </div>
                );
            })}
        </div>
    );
}
