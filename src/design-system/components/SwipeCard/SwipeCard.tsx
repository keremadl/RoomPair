"use client";
import { useRef, type ReactNode } from "react";
import {
  motion,
  useIsPresent,
  useMotionValue,
  usePresenceData,
  useMotionValueEvent,
  useTransform,
  type Variants,
} from "motion/react";
import { motionTokens, springTransition } from "../Motion/Motion";

/** What a swipe decides. */
export type Decision = "like" | "pass";

type Stamp = { className: string; label: ReactNode };

/** Where a card starts: the pose of the card waiting underneath it. */
export type DealPose = { scale: number; y: number; opacity?: number };

/** How far a card must be dragged (px) or flicked (px/s) to decide. */
const DECIDE_OFFSET = 100;
const DECIDE_SPEED = 650;
/** How far a card leans back before a button or key throws it (px). */
const WIND_UP = 18;

/**
 * The draggable card on top of a deck. Put it in
 * `<AnimatePresence custom={exitDirection}>` with a key per card.
 *
 * - Dragged and let go past the threshold, it keeps the speed it was thrown
 *   with and flies off (a spring that starts at the release velocity).
 * - Decided by a button or a key, it leans back a little, then is thrown.
 * - `exitDirection` 0 (undo) sinks it back into the deck instead.
 * - A new card is dealt up from `dealFrom` (the pose of the card that was
 *   waiting underneath), or, with `enterFrom` ±1 (undo), comes back in from
 *   that side.
 *
 * Every duration and spring comes from the motion tokens, so reduced motion
 * makes each change instant. Tilt and stamps follow the drag.
 */
export function SwipeHero({
  children,
  className,
  onDecision,
  tilt = 14,
  stamps,
  enterFrom = 0,
  dealFrom,
  onDragOffset,
}: {
  children: ReactNode;
  className?: string;
  onDecision: (d: Decision) => void;
  /** Degrees of lean at the edge of a drag. */
  tilt?: number;
  stamps?: { like: Stamp; pass: Stamp };
  /** 0: dealt from underneath; ±1: comes back in from that side (undo). */
  enterFrom?: number;
  /** The pose a dealt card starts from (defaults to the deal tokens). */
  dealFrom?: DealPose;
  /** The drag offset (px) while someone drags the card, for the card below. */
  onDragOffset?: (x: number) => void;
}) {
  const tk = motionTokens();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-tilt, tilt]);
  const likeOpacity = useTransform(x, [20, DECIDE_OFFSET + 10], [0, 1]);
  const passOpacity = useTransform(x, [-DECIDE_OFFSET - 10, -20], [1, 0]);
  // Stamps are pressed onto the card: a little large at first, then flat.
  const likeScale = useTransform(x, [20, DECIDE_OFFSET + 10], [1.35, 1]);
  const passScale = useTransform(x, [-DECIDE_OFFSET - 10, -20], [1, 1.35]);
  const present = useIsPresent();
  // The exit direction AnimatePresence was given (0 = back into the deck).
  const leavingTo = usePresenceData() as number | undefined;
  /** Release speed (px/s) of the drag that decided this card; 0 otherwise. */
  const release = useRef(0);
  /** Reporting the drag to the card below, until it has settled back. */
  const tracking = useRef(false);
  const dragging = useRef(false);
  useMotionValueEvent(x, "change", (value) => {
    if (!tracking.current || !present) return;
    onDragOffset?.(value);
    if (!dragging.current && Math.abs(value) < 0.5) tracking.current = false;
  });

  const offscreen = () =>
    typeof window === "undefined" ? 800 : Math.max(window.innerWidth, 640);
  const deal: DealPose = dealFrom ?? tk.deal;
  const variants: Variants = {
    enter: () =>
      enterFrom
        ? { x: enterFrom * offscreen(), scale: 1, y: 0, opacity: 1 }
        : { x: 0, scale: deal.scale, y: deal.y, opacity: deal.opacity ?? 1 },
    rest: { x: 0, scale: 1, y: 0, opacity: 1 },
    exit: (direction: number) => {
      if (!direction)
        // Undo: back into the deck, where the card underneath waits.
        return {
          x: 0,
          scale: tk.deal.scale,
          y: tk.deal.y,
          transition: springTransition(tk.settle),
        };
      const far = direction * offscreen();
      const speed = release.current;
      if (speed && tk.throw > 0)
        // Thrown by hand: carry on at the release speed.
        return {
          x: far,
          transition: {
            type: "spring",
            velocity: speed,
            visualDuration: tk.throw,
            bounce: 0,
            restDelta: 40,
            restSpeed: 400,
          },
        };
      // A button or a key: lean back, then throw.
      return {
        x: [null, -direction * WIND_UP, far],
        transition: {
          duration: tk.throw * 1.15,
          times: [0, 0.22, 1],
          ease: [tk.ease, tk.easeThrow],
        },
      };
    },
  };

  return (
    <motion.div
      className={className}
      // A thrown card stays on top of the one dealt in under it; one going
      // back into the deck (undo) slides under the card coming back. Leaving
      // cards are hidden from assistive tech and can no longer be grabbed.
      style={{
        x,
        rotate,
        touchAction: "pan-y",
        zIndex: present ? 1 : leavingTo ? 2 : 0,
        pointerEvents: present ? undefined : "none",
      }}
      aria-hidden={present ? undefined : true}
      inert={!present}
      drag={present ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.8}
      dragTransition={{
        bounceStiffness: tk.settle.stiffness,
        bounceDamping: tk.settle.damping,
      }}
      onDragStart={() => {
        dragging.current = true;
        tracking.current = true;
      }}
      onDragEnd={(_, info) => {
        dragging.current = false;
        const decision =
          info.offset.x > DECIDE_OFFSET || info.velocity.x > DECIDE_SPEED
            ? "like"
            : info.offset.x < -DECIDE_OFFSET || info.velocity.x < -DECIDE_SPEED
              ? "pass"
              : null;
        if (!decision) return;
        const direction = decision === "like" ? 1 : -1;
        // At least a brisk flick, in the direction of the decision.
        release.current = direction * Math.max(Math.abs(info.velocity.x), 900);
        tracking.current = false;
        onDecision(decision);
      }}
      variants={variants}
      initial="enter"
      animate="rest"
      exit="exit"
      transition={springTransition(tk.settle)}
    >
      {children}
      {stamps && (
        <>
          <motion.div
            style={{ opacity: likeOpacity, scale: likeScale }}
            className={stamps.like.className}
          >
            {stamps.like.label}
          </motion.div>
          <motion.div
            style={{ opacity: passOpacity, scale: passScale }}
            className={stamps.pass.className}
          >
            {stamps.pass.label}
          </motion.div>
        </>
      )}
    </motion.div>
  );
}

/** Kept here for older imports; it lives with the other motion primitives. */
export { Reveal } from "../Motion/Motion";
