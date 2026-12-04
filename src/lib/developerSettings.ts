export function shouldBypassGamePersistence() {
    return (
        import.meta.env.DEV &&
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("bypassPersistence") === "1"
    );
}
