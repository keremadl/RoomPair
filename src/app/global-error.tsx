"use client"; // Error boundaries must be Client Components

import "@/design-system/tokens.css";
import "./globals.css";
import ErrorPage from "./error";

/** Replaces the root layout when it fails, so it brings its own document. */
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
