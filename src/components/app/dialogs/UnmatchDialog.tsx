"use client";
import { useState } from "react";
import { UserMinus } from "@/design-system/icons";
import { Button, Dialog, Text } from "@/design-system";
import { useI18n } from "@/lib/i18n";
import d from "./dialogs.module.css";

/** Last check before a match and its conversation are removed for both people. */
export function UnmatchDialog({
  name,
  onUnmatch,
  onClose,
}: {
  name: string;
  /** Resolves to false when the match could not be removed. */
  onUnmatch: () => Promise<boolean>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <Dialog title={t("Unmatch {name}?", { name })} onClose={onClose}>
      <Text tone="muted" className={d.lead}>
        {t(
          "Your match and the whole conversation disappear for both of you. {name} is not told, and you won’t see them in Discover again. This cannot be undone.",
          { name },
        )}
      </Text>
      {failed && (
        <Text tone="danger" role="alert">
          {t("Something went wrong. Please try again in a moment.")}
        </Text>
      )}
      <div className={d.actions}>
        <Button
          variant="danger"
          leadingIcon={<UserMinus />}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setFailed(false);
            const done = await onUnmatch();
            // On success the dialog is closed by the caller.
            if (!done) {
              setFailed(true);
              setBusy(false);
            }
          }}
        >
          {t("Unmatch")}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          {t("Keep the match")}
        </Button>
      </div>
    </Dialog>
  );
}
