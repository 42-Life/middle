import posthog from './posthog.ts'

// Dedicated logger for PostHog Logs. Only lines emitted through this module are
// exported; the app's existing console output is not captured.
type Attributes = Record<string, string | number | boolean>

function emit(level: 'info' | 'warn' | 'error', message: string, attributes?: Attributes): void {
    try {
        posthog.logger?.[level](message, attributes)
    } catch {
        // Logging must never affect the game.
    }
}

export const logger = {
    info: (message: string, attributes?: Attributes) => emit('info', message, attributes),
    warn: (message: string, attributes?: Attributes) => emit('warn', message, attributes),
    error: (message: string, attributes?: Attributes) => emit('error', message, attributes),
}