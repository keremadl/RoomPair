import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// The app ships no third-party scripts, fonts or images, so everything is
// limited to this origin. Next.js needs inline scripts for hydration (and eval
// in development only); Motion sets inline styles.
// With accounts enabled, the browser talks to the Supabase project directly:
// HTTPS for data, sign-in and photos, WebSocket for live updates.
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();
const backendSources = supabaseOrigin
  ? ` ${supabaseOrigin} ${supabaseOrigin.replace(/^http/, "ws")}`
  : "";

// Error reports go straight to the Sentry ingest host named in the DSN, and
// only when a DSN is set (see src/lib/monitoring).
const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN ?? "";
const sentryOrigin = (() => {
  try {
    const url = new URL(sentryDsn);
    return url.protocol === "https:" ? url.origin : "";
  } catch {
    return "";
  }
})();

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // Members' photos are private files served by the Supabase project.
  `img-src 'self' blob: data:${supabaseOrigin ? ` ${supabaseOrigin}` : ""}`,
  "font-src 'self'",
  `connect-src 'self'${backendSources}${sentryOrigin ? ` ${sentryOrigin}` : ""}${isDev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Browsers that have visited once only ever come back over HTTPS.
          ...(isDev
            ? []
            : [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains",
                },
              ]),
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
// Without a DSN the config is returned untouched and the Sentry build plugin
// is never loaded. Source maps are uploaded only when SENTRY_AUTH_TOKEN (with
// SENTRY_ORG and SENTRY_PROJECT) is set; otherwise that step is skipped.
export default async function nextConfig(): Promise<NextConfig> {
  if (!sentryDsn) return config;
  const { withSentryConfig } = await import("@sentry/nextjs/config");
  const authToken = process.env.SENTRY_AUTH_TOKEN;
  return withSentryConfig(
    {
      ...config,
      // The browser bundle cannot read server variables; pass the name on.
      env: { SENTRY_ENVIRONMENT: process.env.SENTRY_ENVIRONMENT ?? "" },
    },
    {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken,
      sourcemaps: { disable: !authToken },
      release: { create: Boolean(authToken) },
      telemetry: false,
      silent: !process.env.CI,
      suppressOnRouterTransitionStartWarning: true,
      bundleSizeOptimizations: {
        excludeDebugStatements: true,
        excludeReplayIframe: true,
        excludeReplayShadowDom: true,
        excludeReplayWorker: true,
      },
    },
  );
}
