import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { styles } from "../constants/styles";
import "./StatsPager.css";

export interface StatsPage {
    /** Accessible name for the page and its dot. */
    label: string;
    content: ReactNode;
}

/**
 * Horizontally swipeable pages with indicator dots.
 *
 *  - Touch swipe and two-finger trackpad swipe: native scroll-snap (see StatsPager.css).
 *  - Left / right arrow keys: handled on window while this is mounted.
 *  - Dots: show the current page and jump to a page when clicked.
 *
 * Renders the pager and the dots as siblings, so put it inside a flex column.
 */
export function StatsPager({ pages, footer }: { pages: readonly StatsPage[]; footer?: ReactNode }) {
    const pagerRef = useRef<HTMLDivElement>(null);
    const frameRef = useRef(0);
    const [index, setIndex] = useState(0);

    // Which page is showing, judged from the scroll position (works mid-swipe too).
    const readIndex = useCallback(() => {
        const pager = pagerRef.current;
        return pager && pager.clientWidth ? Math.round(pager.scrollLeft / pager.clientWidth) : 0;
    }, []);

    const goTo = useCallback(
        (target: number) => {
            const pager = pagerRef.current;
            if (!pager) return;
            const clamped = Math.max(0, Math.min(target, pages.length - 1));
            // Smooth or instant is decided by CSS scroll-behavior (and prefers-reduced-motion).
            pager.scrollTo({ left: clamped * pager.clientWidth });
        },
        [pages.length],
    );

    const handleScroll = useCallback(() => {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = requestAnimationFrame(() => setIndex(readIndex()));
    }, [readIndex]);

    useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            // Leave browser shortcuts alone (for example Alt+Left = back).
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

            event.preventDefault();
            goTo(readIndex() + (event.key === "ArrowRight" ? 1 : -1));
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [goTo, readIndex]);

    return (
        <>
            <div
                aria-label="Stats screens"
                aria-roledescription="carousel"
                className="stats-pager"
                onScroll={handleScroll}
                ref={pagerRef}
                role="group"
            >
                {pages.map((page) => (
                    <section aria-label={page.label} className={styles.statsScroll} key={page.label} role="group">
                        {page.content}
                    </section>
                ))}
            </div>

            {footer}

            <div className="stats-dots">
                {pages.map((page, i) => (
                    <button
                        aria-current={i === index ? "true" : undefined}
                        aria-label={`Show ${page.label}`}
                        className={`stats-dot${i === index ? " stats-dot--active" : ""}`}
                        key={page.label}
                        onClick={() => goTo(i)}
                        type="button"
                    />
                ))}
            </div>
        </>
    );
}