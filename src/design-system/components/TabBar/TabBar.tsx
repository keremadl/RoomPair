"use client";
import { useId, type ReactNode } from "react";
import { motion } from "motion/react";
import { cx } from "../../cx";
import { motionTokens, springTransition } from "../Motion/Motion";
import s from "./TabBar.module.css";

export type TabBarItem<Id extends string = string> = {
  id: Id;
  label: string;
  /** A decorative icon (aria-hidden); the label names the tab. */
  icon: ReactNode;
  /** A small count badge on the icon (new likes, unread messages). */
  count?: number;
};

/**
 * The phone tab bar, docked to the bottom edge: a full-width strip on the
 * app surface with an edge towards the page and the safe area inside it.
 * Items spread across the width with a little room at the sides; the
 * current tab's icon sits in a filled capsule, which springs to the next tab.
 *
 * Pages under it keep `--tabbar-clearance` free at the bottom, so their last
 * item scrolls above the bar. `hidden` removes it (a focused page such as an
 * open conversation); it rises back in when shown again.
 * `placement="inline"` renders it in the flow (design-system specimens).
 */
export function TabBar<Id extends string>({
  label,
  items,
  current,
  onSelect,
  hidden = false,
  placement = "fixed",
  className,
}: {
  /** The navigation landmark's name, e.g. "Mobile navigation". */
  label: string;
  items: TabBarItem<Id>[];
  current: Id;
  onSelect: (id: Id) => void;
  hidden?: boolean;
  placement?: "fixed" | "inline";
  className?: string;
}) {
  // One pill per bar: two bars on a page must not swap pills.
  const pillId = `tabbar-pill-${useId()}`;
  const slide = springTransition(motionTokens().slide);
  return (
    <nav
      aria-label={label}
      className={cx(s.bar, className)}
      data-placement={placement}
      hidden={hidden || undefined}
    >
      <div className={s.items}>
        {items.map(({ id, label: name, icon, count }) => (
          <button
            key={id}
            type="button"
            className={s.tab}
            aria-current={current === id ? "page" : undefined}
            onClick={() => onSelect(id)}
          >
            <span className={s.icon}>
              {current === id && (
                <motion.span
                  layoutId={pillId}
                  className={s.pill}
                  transition={slide}
                  aria-hidden="true"
                />
              )}
              {icon}
              {!!count && (
                // Re-keyed by the number, so a new one bumps the badge.
                <span key={count} className={s.count}>
                  {count}
                </span>
              )}
            </span>
            <span className={s.label}>{name}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
