import type { Instrumentation } from "next";
import { monitoringEnabled, startMonitoring } from "@/lib/monitoring";

// Server and Edge error tracking; does nothing without NEXT_PUBLIC_SENTRY_DSN.
export async function register() {
  await startMonitoring();
}

export const onRequestError: Instrumentation.onRequestError = async (
  ...args
) => {
  if (!monitoringEnabled) return;
  const { captureRequestError } = await import("@sentry/nextjs");
  captureRequestError(...args);
};
