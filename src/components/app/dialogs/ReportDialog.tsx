"use client";
import { useState } from "react";
import { Ban, Flag, UserMinus } from "@/design-system/icons";
import { Button, Dialog, Heading, Select, Text } from "@/design-system";
import { useI18n } from "@/lib/i18n";
import type { Profile } from "@/lib/types";
import d from "./dialogs.module.css";

const reasons = [
  "Misleading profile",
  "Inappropriate messages",
  "Suspicious listing",
  "Something else",
];

export function ReportDialog({
  profile: p,
  demo,
  onClose,
  onReport,
  onBlock,
  onUnmatch,
}: {
  profile: Profile;
  /** In the browser-only demo a report goes nowhere, and the dialog says so. */
  demo: boolean;
  onClose: () => void;
  onReport: (reason: string) => void;
  onBlock: () => void;
  /** Only for someone you are matched with: asks before ending the match. */
  onUnmatch?: () => void;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState(reasons[0]);
  return (
    <Dialog title={t("Profile options")} onClose={onClose}>
      {onUnmatch && (
        <section className={d.divided}>
          <Heading level={3}>{t("Unmatch {name}", { name: p.name })}</Heading>
          <Text tone="muted" className={d.spaced}>
            {t("Ends your match and deletes the conversation for both of you.")}
          </Text>
          <div className={d.actions}>
            <Button
              variant="secondary"
              leadingIcon={<UserMinus />}
              onClick={onUnmatch}
              fullWidth
            >
              {t("Unmatch")}
            </Button>
          </div>
        </section>
      )}
      <Heading level={3}>
        {t("Report or block {name}", { name: p.name })}
      </Heading>
      <Text tone="muted" className={d.spaced}>
        {demo
          ? t(
              "Blocking hides them and removes your chat. Reports are only saved in this demo.",
            )
          : t(
              "Blocking hides them and removes your chat. Reports are read by the moderators.",
            )}
      </Text>
      <Select
        className={d.spaced}
        label={t("Reason for reporting")}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        options={reasons.map((r) => ({ value: r, label: t(r) }))}
      />
      <div className={d.actions}>
        <Button
          variant="secondary"
          leadingIcon={<Flag />}
          onClick={() => onReport(reason)}
          fullWidth
        >
          {demo ? t("Save a demo report") : t("Send report")}
        </Button>
        <Button
          variant="danger"
          leadingIcon={<Ban />}
          onClick={onBlock}
          fullWidth
        >
          {t("Block {name}", { name: p.name })}
        </Button>
      </div>
    </Dialog>
  );
}
