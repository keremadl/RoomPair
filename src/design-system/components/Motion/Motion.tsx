"use client";
import {
  Children,
  cloneElement,
  isValidElement,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import { cx } from "../../cx";
import s from "./Motion.module.css";

/**
 * How a page arrives:
 * - push: a sub-page opens (slides in from the right);
 * - pop: back to the page underneath (slides in from the left);
 * - fade: a tab change or a tab panel (a short fade).
 */
export type PageMotion = "push" | "pop" | "fade";

const read = (el: Element, name: string) =>
  getComputedStyle(el).getPropertyValue(name).trim();
const toMs = (value: string) => {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return 0;
  return value.endsWith("ms") ? n : value.endsWith("s") ? n * 1000 : n;
};

export type PageTransitionProps = HTMLAttributes<HTMLDivElement> & {
  /** Change it to play the transition (e.g. the view or sub-page name). */
  transitionKey: string;
  motion?: PageMotion;
};

/**
 * Plays an enter transition whenever `transitionKey` changes, without remounting the
 * children, so their state survives. Not on first render. Durations and
 * easing come from tokens (--duration-page, --ease-page, --duration-base,
 * --motion-distance-page); under reduced motion they are 0 and nothing
 * moves. It moves with a relative offset rather than a transform, so fixed
 * children (a chat composer) and sticky ones keep their place, and
 * `overflow-x: clip` on the app keeps the page from widening.
 * Pass role/id/aria-* to use it as a tab panel.
 */
export function PageTransition({
  transitionKey,
  motion = "fade",
  className,
  children,
  ...rest
}: PageTransitionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const kind = useRef(motion);
  useLayoutEffect(() => {
    kind.current = motion;
  });
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el || typeof el.animate !== "function") return;
    const fade = kind.current === "fade";
    const duration = toMs(
      read(el, fade ? "--duration-base" : "--duration-page"),
    );
    if (!duration) return;
    const easing =
      read(el, fade ? "--ease-standard" : "--ease-page") || "ease-out";
    const distance = read(el, "--motion-distance-page") || "1.5rem";
    const from =
      kind.current === "push"
        ? distance
        : kind.current === "pop"
          ? `calc(${distance} * -1)`
          : "0px";
    const animation = el.animate(
      [
        { opacity: 0, left: from },
        { opacity: 1, left: "0px" },
      ],
      { duration, easing, fill: "backwards" },
    );
    return () => animation.cancel();
  }, [transitionKey]);
  return (
    <div ref={ref} className={cx(s.page, className)} {...rest}>
      {children}
    </div>
  );
}

type StaggerTag = "ul" | "ol" | "div";

export type StaggerProps = HTMLAttributes<HTMLElement> & {
  as?: StaggerTag;
  children: ReactNode;
};

/**
 * A list whose items rise in one after another when they mount
 * (--stagger-step apart, capped at --stagger-max). Use it for grids of
 * tiles and lists of rows; give each child a stable key so re-renders
 * don't replay it.
 */
export function Stagger({
  as: Tag = "ul",
  className,
  children,
  ...rest
}: StaggerProps) {
  let index = 0;
  return (
    <Tag className={cx(s.stagger, className)} {...rest}>
      {Children.map(children, (child) => {
        if (!isValidElement(child)) return child;
        const el = child as ReactElement<{ style?: CSSProperties }>;
        return cloneElement(el, {
          style: {
            ...el.props.style,
            "--stagger-index": index++,
          } as CSSProperties,
        });
      })}
    </Tag>
  );
}

/** Rises a block in whenever `id` changes (e.g. a new profile's details). */
export function Reveal({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id: string;
}) {
  return (
    <div key={id} className={cx(s.rise, className)}>
      {children}
    </div>
  );
}

const bezier = (
  value: string,
): [number, number, number, number] | undefined => {
  const m = /cubic-bezier\(([^)]+)\)/.exec(value);
  const n = m?.[1].split(",").map(Number);
  return n && n.length === 4 && n.every(Number.isFinite)
    ? (n as [number, number, number, number])
    : undefined;
};

/**
 * Motion tokens as numbers for motion/react (Dialog, Toast): durations in
 * seconds and easing curves, read from the active language's element so a
 * theme's --ease-page applies. 0 under reduced motion, like the CSS side.
 */
export function motionTokens() {
  const el =
    typeof document === "undefined"
      ? null
      : (document.querySelector("[data-direction]") ??
        document.documentElement);
  const get = (name: string) => (el ? read(el, name) : "");
  const seconds = (name: string, fallback: string) =>
    toMs(get(name) || fallback) / 1000;
  const number = (name: string, fallback: number) => {
    const n = parseFloat(get(name));
    return Number.isFinite(n) ? n : fallback;
  };
  const spring = (name: string, duration: string, bounce: number) =>
    toSpring(
      seconds(`--spring-${name}-duration`, duration),
      number(`--spring-${name}-bounce`, bounce),
    );
  const rem = el
    ? parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    : 16;
  const length = (name: string, fallback: number) => {
    const v = get(name);
    const n = parseFloat(v);
    if (!Number.isFinite(n)) return fallback;
    return v.endsWith("rem") ? n * rem : n;
  };
  return {
    base: seconds("--duration-base", "200ms"),
    page: seconds("--duration-page", "260ms"),
    ease: bezier(get("--ease-standard")) ?? [0.2, 0, 0, 1],
    easePage: bezier(get("--ease-page")) ?? [0.2, 0, 0, 1],
    easeExit: bezier(get("--ease-exit")) ?? [0.3, 0, 1, 1],
    rise: get("--motion-distance-rise") || "0.5rem",
    /** A card or an indicator coming to rest. */
    settle: spring("settle", "380ms", 0.15),
    /** A heart, stamp or badge popping in. */
    pop: spring("pop", "420ms", 0.4),
    /** An indicator sliding along a bar (the tab bar's pill): barely any
     *  overshoot, so it never leaves its track. */
    slide: spring("slide", "380ms", 0.1),
    /** A card thrown off by a button or a key. */
    throw: seconds("--duration-throw", "380ms"),
    easeThrow: bezier(get("--ease-throw")) ?? [0.55, 0.1, 0.7, 0.5],
    /** One-off flourishes (a heart beat, the typing dots). */
    celebrate: seconds("--duration-celebrate", "900ms"),
    /** Display type: words drifting together, letters revealed one by one. */
    drift: seconds("--duration-drift", "520ms"),
    reveal: seconds("--duration-reveal", "320ms"),
    letter: seconds("--stagger-letter", "55ms"),
    /** How far out (em) the outermost drifting word starts. */
    driftEm: number("--motion-distance-drift", 0.6),
    /** A photo print sliding in: where from (px) and how it settles. */
    printFrom: length("--motion-distance-print", 256),
    print: spring("print", "480ms", 0.15),
    /** The next card waiting under the top one: its scale and drop in px. */
    deal: {
      scale: number("--motion-scale-deal", 0.94),
      y: length("--motion-distance-deal", 16),
    },
  };
}

/** A spring from motion tokens; an instant change when the duration is 0. */
export type SpringToken = {
  duration: number;
  bounce: number;
  /** The same spring as stiffness/damping, for drag snap-back. */
  stiffness: number;
  damping: number;
};

function toSpring(duration: number, bounce: number): SpringToken {
  // motion/react's own conversion from a visual duration and a bounce.
  const root = (2 * Math.PI) / Math.max(duration * 1.2, 0.001);
  const stiffness = root * root;
  const damping =
    2 * Math.min(1, Math.max(0.05, 1 - bounce)) * Math.sqrt(stiffness);
  return { duration, bounce, stiffness, damping };
}

/** A motion/react transition for a spring token (instant when it is 0). */
export function springTransition(spring: SpringToken, delay = 0) {
  return spring.duration === 0
    ? { duration: 0 }
    : {
        type: "spring" as const,
        visualDuration: spring.duration,
        bounce: spring.bounce,
        delay,
      };
}
