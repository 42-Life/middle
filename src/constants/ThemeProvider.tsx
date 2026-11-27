import type { CSSProperties, ReactNode } from "react";
import { styles } from "./styles";
import { theme, type AppTheme } from "./theme";

type ThemeVariables = CSSProperties & Record<`--${string}`, string>;

export function ThemeProvider({
                                  children,
                                  value = theme,
                              }: {
    children: ReactNode;
    value?: AppTheme;
}) {
    const variables: ThemeVariables = {
        "--color-background": value.colors.background,
        "--color-surface": value.colors.surface,
        "--color-surface-active": value.colors.surfaceActive,
        "--color-accent": value.colors.accent,
        "--color-feedback": value.colors.feedback,
        "--color-text": value.colors.text,
        "--color-text-muted": value.colors.textMuted,
        "--color-focus": value.colors.focus,
        "--font-entry": value.fonts.entry,
        "--font-label": value.fonts.label,
        "--font-supporting": value.fonts.supporting,
        "--radius-control": value.radii.control,
        "--size-letter-box": value.sizes.letterBox,
        "--size-key-height": value.sizes.keyboardKeyHeight,
        "--size-board-gap": value.sizes.boardGap,
    };

    return (
        <div className={styles.themeRoot} style={variables}>
            {children}
        </div>
    );
}
