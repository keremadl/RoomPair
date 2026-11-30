import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

/**
 * Privacy filters for error reports. A report keeps what is needed to find a
 * bug (error type, stack, page path, browser) and drops everything that could
 * identify a member or carry what they wrote: user, cookies, headers, request
 * bodies, query strings, tokens, emails, console output and UI text.
 */

const MAX_TEXT = 500;

/** Drops the query string and fragment from a URL or path. */
export const stripQuery = (url: string) => url.replace(/[?#][\s\S]*$/, "");

/** Removes emails, tokens, keys and query strings from free text. */
export function scrubText(text: string): string {
  return text
    .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "[token]")
    .replace(/\bsb_(?:publishable|secret)_[\w-]+/g, "[key]")
    .replace(/\b(Bearer|Basic)\s+[^\s"']+/gi, "$1 [token]")
    .replace(/((?:https?|wss?):\/\/[^\s?#"']+)[?#][^\s"']*/g, "$1")
    .slice(0, MAX_TEXT);
}

const KEPT_HEADERS = new Set(["user-agent"]);

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  delete event.extra;
  if (event.request) {
    const { method, url, headers } = event.request;
    event.request = {
      method,
      url: url ? stripQuery(url) : undefined,
      headers: Object.fromEntries(
        Object.entries(headers ?? {}).filter(([name]) =>
          KEPT_HEADERS.has(name.toLowerCase()),
        ),
      ),
    };
  }
  if (event.transaction) event.transaction = stripQuery(event.transaction);
  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
    for (const frame of exception.stacktrace?.frames ?? []) delete frame.vars;
  }
  if (event.breadcrumbs)
    event.breadcrumbs = event.breadcrumbs.flatMap((crumb) => {
      const kept = scrubBreadcrumb(crumb);
      return kept ? [kept] : [];
    });
  return event;
}

/** Only navigation and network breadcrumbs are kept, without their contents. */
export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  const { category, data } = crumb;
  if (category === "navigation")
    return {
      ...crumb,
      data: {
        from:
          typeof data?.from === "string" ? stripQuery(data.from) : undefined,
        to: typeof data?.to === "string" ? stripQuery(data.to) : undefined,
      },
    };
  if (category === "fetch" || category === "xhr" || category === "http")
    return {
      ...crumb,
      message: undefined,
      data: {
        method: data?.method,
        url: typeof data?.url === "string" ? stripQuery(data.url) : undefined,
        status_code: data?.status_code,
      },
    };
  // Console output, clicks and typing can carry messages, names or emails.
  return null;
}
