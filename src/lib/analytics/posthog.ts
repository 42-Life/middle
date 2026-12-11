import posthog from 'posthog-js'

// Initialise PostHog when application loads
const token = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN as string | undefined
const host = import.meta.env.VITE_PUBLIC_POSTHOG_HOST as string | undefined

function missing(name: string): void {
    if (import.meta.env.DEV) {
        throw new Error(
            `${name} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${name} is configured`,
        )
    }
}

if (token && host) {
    posthog.init(token, {
        api_host: host,
        defaults: '2026-08-30',

        // Autocapture uncaught errors and unhandled promise rejections as $exception events
        capture_exceptions: true,

        // Track # page visits
        capture_pageview: "history_change",

        // Anonymise analytics, since Middle does not implement user accounts
        person_profiles: "identified_only",

        // Minimise capture of user interactions. Only tracking the bare minimum required for macro-level game stats
        autocapture: false,

        // Identifies this app's structured logs (posthog.logger) in PostHog Logs
        logs: {
            serviceName: 'middle-web',
            environment: import.meta.env.MODE,
        },

    })
} else {
    if (!token) missing('VITE_PUBLIC_POSTHOG_PROJECT_TOKEN')
    if (!host) missing('VITE_PUBLIC_POSTHOG_HOST')
}

export default posthog
