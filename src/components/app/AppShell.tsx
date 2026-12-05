"use client";
import {
  useEffect,
  useRef,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  CircleHelp,
  Compass,
  Heart,
  MessageCircle,
  Smile,
} from "@/design-system/icons";
import { motion } from "motion/react";
import { Toast, TopBar, motionTokens, springTransition } from "@/design-system";
import {
  defaultLanguage,
  directionFontVariables,
} from "@/design-system/languages";
import { useI18n } from "@/lib/i18n";
import { Brand } from "./Brand";
import s from "./AppShell.module.css";

export type View = "discover" | "likes" | "messages" | "profile";

/**
 * The app frame: the top bar (page title, or back + title on a sub-page,
 * and the page's icons), sidebar on wide screens, tab bar on phones.
 * The design language (Card) comes from data-direction; everything inside
 * reads its tokens.
 */
export function AppShell({
  view,
  onNavigate,
  counts,
  onHelp,
  toast,
  title,
  actions,
  onBack,
  person,
  focused = false,
  palette,
  theme,
  children,
}: {
  view: View;
  onNavigate: (view: View) => void;
  counts: { likes: number; messages: number };
  onHelp: () => void;
  toast: string;
  /** The page title, shown in the top bar. */
  title: string;
  /** The page's icon buttons, at the top right. */
  actions?: ReactNode;
  /** Set on a sub-page: shows a back button before the title. */
  onBack?: () => void;
  /** A page about one person (an open conversation); see TopBar. */
  person?: ComponentProps<typeof TopBar>["person"];
  /** Phones: hide the tab bar, so the page (a conversation) gets the room. */
  focused?: boolean;
  /** Colour palette (Card palette id) and the theme in effect. */
  palette: string;
  theme: "light" | "dark";
  children: ReactNode;
}) {
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  // The highlight of the current page slides to the new one.
  const slide = springTransition(motionTokens().settle);
  // The page around the shell (overscroll, native controls) follows too.
  useEffect(() => {
    const html = document.documentElement;
    html.style.colorScheme = theme;
    html.dataset.theme = theme;
    if (root.current)
      document.body.style.background = getComputedStyle(root.current)
        .getPropertyValue("--color-bg")
        .trim();
  }, [palette, theme]);
  const nav: {
    id: View;
    label: string;
    icon: typeof Compass;
    count?: number;
  }[] = [
    { id: "discover", label: t("nav.discover"), icon: Compass },
    { id: "likes", label: t("nav.likes"), icon: Heart, count: counts.likes },
    {
      id: "messages",
      label: t("nav.messages"),
      icon: MessageCircle,
      count: counts.messages,
    },
    { id: "profile", label: t("nav.profile"), icon: Smile },
  ];
  return (
    <div
      className={`${s.app} ${directionFontVariables}`}
      ref={root}
      data-direction={defaultLanguage}
      data-palette={palette}
      data-theme={theme}
      data-focused={focused ? "" : undefined}
      style={{ "--sticky-offset": "var(--shell-bar-height)" } as CSSProperties}
    >
      <a href="#main" className={s.skip}>
        {t("Skip to content")}
      </a>
      <TopBar
        title={title}
        actions={actions}
        onBack={onBack}
        backLabel={t("Back")}
        person={person}
      />

      <div className={s.body}>
        <aside className={s.sidebar}>
          <button
            type="button"
            className={s.brandButton}
            onClick={() => onNavigate("discover")}
            aria-label={t("RoomPair home")}
          >
            <Brand />
          </button>
          <nav aria-label={t("Main navigation")} className={s.sideNav}>
            {nav.map(({ id, label, icon: Icon, count }) => (
              <button
                key={id}
                type="button"
                className={s.sideItem}
                aria-current={view === id ? "page" : undefined}
                onClick={() => onNavigate(id)}
              >
                {view === id && (
                  <motion.span
                    layoutId="side-current"
                    className={s.sidePill}
                    transition={slide}
                    aria-hidden="true"
                  />
                )}
                <Icon aria-hidden="true" />
                <span className={s.sideLabel}>{label}</span>
                {!!count && (
                  // Re-keyed by the number, so a new like bumps the badge.
                  <span key={count} className={s.count}>
                    {count}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <button type="button" className={s.help} onClick={onHelp}>
            <CircleHelp aria-hidden="true" />
            {t("Help")}
          </button>
        </aside>
        <main id="main" className={s.main} tabIndex={-1}>
          {children}
        </main>
      </div>

      <nav
        aria-label={t("Mobile navigation")}
        className={s.tabbar}
        hidden={focused || undefined}
      >
        {nav.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            type="button"
            className={s.tab}
            aria-current={view === id ? "page" : undefined}
            onClick={() => onNavigate(id)}
          >
            {view === id && (
              <motion.span
                layoutId="tab-current"
                className={s.tabPill}
                transition={slide}
                aria-hidden="true"
              />
            )}
            <span className={s.tabIcon}>
              <Icon aria-hidden="true" />
              {!!count && (
                <span key={count} className={s.tabCount}>
                  {count}
                </span>
              )}
            </span>
            <span className={s.tabLabel}>{label}</span>
          </button>
        ))}
      </nav>
      <Toast message={toast} />
    </div>
  );
}
