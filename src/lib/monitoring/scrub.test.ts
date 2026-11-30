import assert from "node:assert/strict";
import test from "node:test";
import type { ErrorEvent } from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent, scrubText } from "./scrub";

test("free text loses emails, tokens, keys and query strings", () => {
  const text = scrubText(
    "ana@example.lv sent eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln with sb_publishable_abc123 and Bearer abc.def to https://x.supabase.co/rest/v1/profiles?id=eq.42&select=bio#top",
  );
  assert.equal(
    text,
    "[email] sent [token] with [key] and Bearer [token] to https://x.supabase.co/rest/v1/profiles",
  );
});

test("an event keeps the error and path but drops personal data", () => {
  const event: ErrorEvent = {
    type: undefined,
    message: "failed for ana@example.lv",
    user: { id: "u1", email: "ana@example.lv", ip_address: "1.2.3.4" },
    extra: { body: "Hi, is the room still free?" },
    transaction: "/chat?with=ana",
    request: {
      method: "POST",
      url: "https://roompair.app/api/x?token=secret",
      headers: { "User-Agent": "Firefox", Cookie: "sb=1", Authorization: "x" },
      cookies: { sb: "1" },
      data: '{"body":"Hi"}',
      query_string: "token=secret",
    },
    exception: {
      values: [
        {
          type: "BackendError",
          value: "save failed (42501) for ana@example.lv",
          stacktrace: { frames: [{ function: "send", vars: { body: "Hi" } }] },
        },
      ],
    },
    breadcrumbs: [
      { category: "console", message: "message body: Hi" },
      { category: "ui.click", message: "button[aria-label=Ana]" },
      {
        category: "fetch",
        data: { method: "GET", url: "https://x.co/a?b=c", status_code: 500 },
      },
    ],
  };
  const scrubbed = scrubEvent(event);
  assert.equal(scrubbed.user, undefined);
  assert.equal(scrubbed.extra, undefined);
  assert.equal(scrubbed.message, "failed for [email]");
  assert.equal(scrubbed.transaction, "/chat");
  assert.deepEqual(scrubbed.request, {
    method: "POST",
    url: "https://roompair.app/api/x",
    headers: { "User-Agent": "Firefox" },
  });
  const [exception] = scrubbed.exception!.values!;
  assert.equal(exception.value, "save failed (42501) for [email]");
  assert.equal(exception.stacktrace!.frames![0].vars, undefined);
  assert.deepEqual(scrubbed.breadcrumbs, [
    {
      category: "fetch",
      message: undefined,
      data: { method: "GET", url: "https://x.co/a", status_code: 500 },
    },
  ]);
});

test("navigation breadcrumbs keep only paths", () => {
  assert.deepEqual(
    scrubBreadcrumb({
      category: "navigation",
      data: { from: "/a?x=1", to: "/b#c" },
    }),
    { category: "navigation", data: { from: "/a", to: "/b" } },
  );
});
