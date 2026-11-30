import { startMonitoring } from "@/lib/monitoring";

// Browser error tracking; does nothing without NEXT_PUBLIC_SENTRY_DSN.
void startMonitoring();
