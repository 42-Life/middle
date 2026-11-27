export const theme = {
    colors: {
        background: "#424242",
        surface: "#676565",
        surfaceActive: "#858383",
        accent: "#53b15f",
        feedback: "#f0c84b",
        text: "#ffffff",
        textMuted: "#bbbbbb",
        focus: "#8ad794",
    },
    fonts: {
        entry: "'Alata:Regular', sans-serif",
        label: "'Inter:Bold', sans-serif",
        supporting: "'Roboto:Light', sans-serif",
    },
    radii: {
        control: "5px",
    },
    sizes: {
        letterBox: "61px",
        keyboardKeyHeight: "40px",
        boardGap: "9px",
    },
} as const;

export type AppTheme = typeof theme;
