import { scrubBreadcrumb, scrubEvent } from "./scrub";

/**
 * Error tracking with Sentry. Without NEXT_PUBLIC_SENTRY_DSN (demo mode, CI,
 * local development) nothing here runs: the SDK is never loaded or started
 * and no request leaves the browser or server. The SDK is imported on demand
 * so the demo does not download it either.
 */
export const monitoringEnabled = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);

/** Options shared by the browser, Node.js and Edge SDKs. */
export const sentryOptions = () => ({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT || undefined,
  // No IP address, cookies or user details; no session replay; no tracing.
  sendDefaultPii: false,
  tracesSampleRate: 0,
  maxBreadcrumbs: 30,
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
});

/** Starts the SDK of the current runtime when a DSN is configured. */
export async function startMonitoring() {
  if (!monitoringEnabled) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init(sentryOptions());
}

/** Reports an error; tags must be fixed identifiers, never user content. */
export function captureError(error: unknown, tags?: Record<string, string>) {
  if (!monitoringEnabled) return;
  void import("@sentry/nextjs")
    .then((Sentry) => Sentry.captureException(error, { tags }))
    .catch(() => {});
}
