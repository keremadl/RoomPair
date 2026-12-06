"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Heart, Send, Sparkles } from "@/design-system/icons";
import { Chip } from "@/design-system/components/Chip/Chip";
import { IconButton } from "@/design-system/components/IconButton/IconButton";
import {
  motionTokens,
  springTransition,
} from "@/design-system/components/Motion/Motion";
import { useText } from "@/design-system/text/TextProvider";
import m from "./match.module.css";

export type MatchPerson = { name: string; age?: number; photo: string };

/**
 * The confetti that bursts from the heart when the cards meet: angle (deg,
 * 0 = up), how far it flies (rem), how much it spins and its shape. Fixed,
 * so every match looks the same and nothing differs between renders.
 */
const confetti: { angle: number; reach: number; spin: number; kind: string }[] =
  [
    { angle: -80, reach: 9, spin: -260, kind: "strip" },
    { angle: -55, reach: 7, spin: 200, kind: "dot" },
    { angle: -30, reach: 10, spin: -180, kind: "petal" },
    { angle: -8, reach: 8, spin: 300, kind: "strip" },
    { angle: 14, reach: 10.5, spin: -220, kind: "dot" },
    { angle: 38, reach: 8, spin: 240, kind: "petal" },
    { angle: 62, reach: 9.5, spin: -300, kind: "strip" },
    { angle: 86, reach: 7, spin: 180, kind: "dot" },
    { angle: 112, reach: 8.5, spin: -200, kind: "strip" },
    { angle: 140, reach: 6.5, spin: 260, kind: "petal" },
    { angle: -112, reach: 8.5, spin: 220, kind: "dot" },
    { angle: -140, reach: 6.5, spin: -240, kind: "strip" },
  ];

/**
 * The full-screen "Team up!" moment after a mutual like. Two character cards
 * slide in from the sides and lock together, a heart badge pops, the title
 * lands like the swipe stamp, then a message box and quick starters. Timing
 * comes from the motion tokens, so reduced motion shows it all at once.
 * Put it in a full-screen Dialog for focus handling and Escape.
 */
export function MatchScreen({
  you,
  them,
  fit,
  place,
  starters,
  onSend,
  onClose,
}: {
  you: MatchPerson;
  them: MatchPerson;
  /** The % fit between you. */
  fit: number;
  /** Their room, when you are looking for one. */
  place?: { price: number; area: string };
  /** One-tap first messages. */
  starters: string[];
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  const t = useText();
  const [text, setText] = useState("");
  const tk = motionTokens();
  const still = tk.page === 0;
  // Delays scale with the page duration, so reduced motion makes them 0.
  const at = (n: number) => (still ? 0 : tk.page * n);
  // The cards fly in and knock into each other at `impact`: they push a
  // little past their place, bounce back, and the heart, the confetti and
  // a shock ring go off from where they touched.
  const impact = at(1.4);
  // In rem, the same on the server and in the browser (no hydration diff).
  const rem = (n: number) => `${n}rem`;
  const card = (side: -1 | 1, p: MatchPerson) => (
    <motion.figure
      className={m.card}
      data-side={side < 0 ? "left" : "right"}
      initial={
        still
          ? false
          : { x: rem(side * 40), rotate: side * 28, opacity: 0, scale: 1 }
      }
      animate={{
        x: still ? rem(0) : [rem(side * 40), rem(side * -0.6), rem(0)],
        rotate: still ? side * 7 : [side * 28, side * 2, side * 7],
        scale: still ? 1 : [1, 0.94, 1],
        opacity: 1,
      }}
      transition={{
        duration: impact + at(0.9),
        times: [0, impact / (impact + at(0.9)) || 0, 1],
        ease: [tk.easeThrow, tk.easePage],
        opacity: { duration: at(0.4) },
      }}
    >
      <img src={p.photo} alt="" />
      <figcaption className={m.tag}>
        {p.name}
        {p.age ? `, ${p.age}` : ""}
      </figcaption>
    </motion.figure>
  );
  const rise = (delay: number) => ({
    initial: still ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: tk.page, ease: tk.ease, delay: at(delay) },
  });
  return (
    <div className={m.screen}>
      <motion.div
        className={m.rings}
        aria-hidden="true"
        initial={still ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{
          duration: tk.celebrate,
          ease: tk.ease,
          delay: impact,
        }}
      />
      <div className={m.cards}>
        {card(-1, you)}
        {card(1, them)}
        <motion.span
          className={m.heart}
          aria-hidden="true"
          initial={still ? false : { scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={springTransition(tk.pop, impact)}
        >
          <span className={m.beat}>
            <Heart />
          </span>
        </motion.span>
        {!still && (
          <>
            <motion.span
              className={m.shock}
              aria-hidden="true"
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: [0.3, 0.3, 3.2], opacity: [0, 0.9, 0] }}
              transition={{
                duration: tk.celebrate * 0.7,
                times: [0, 0.01, 1],
                ease: tk.ease,
                delay: impact,
              }}
            />
            {confetti.map((c, i) => {
              const rad = (c.angle * Math.PI) / 180;
              const dx = Math.sin(rad) * c.reach;
              const dy = -Math.cos(rad) * c.reach;
              return (
                <motion.span
                  key={i}
                  className={m.confetti}
                  data-kind={c.kind}
                  data-tone={i % 3}
                  aria-hidden="true"
                  initial={{ x: 0, y: 0, scale: 0 }}
                  animate={{
                    x: ["0rem", `${dx * 1.2}rem`, `${dx * 1.4}rem`],
                    // Out with the burst, then gravity takes over.
                    y: ["0rem", `${dy * 1.2}rem`, `${dy * 1.2 + 8}rem`],
                    rotate: [0, c.spin * 0.6, c.spin],
                    scale: [0, 1.15, 0.8],
                    opacity: [1, 1, 0],
                  }}
                  transition={{
                    duration: tk.celebrate * 1.3,
                    times: [0, 0.3, 1],
                    ease: [tk.ease, tk.easeFall],
                    delay: impact,
                  }}
                />
              );
            })}
          </>
        )}
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className={m.spark}
            data-spark={i}
            aria-hidden="true"
            initial={still ? false : { scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={springTransition(tk.pop, impact + at(0.5 + i * 0.25))}
          >
            <Sparkles />
          </motion.span>
        ))}
      </div>

      <motion.h2
        className={m.title}
        initial={still ? false : { scale: 1.8, rotate: -14, opacity: 0 }}
        animate={{ scale: 1, rotate: -4, opacity: 1 }}
        transition={{
          ...springTransition(tk.pop, impact + at(0.5)),
          opacity: { duration: at(0.3), delay: impact + at(0.5) },
        }}
      >
        {t("Team up!")}
      </motion.h2>

      <motion.div className={m.lead} {...rise(2.3)}>
        <p>
          {t("You and {name} both want to live together.", {
            name: them.name,
          })}
        </p>
        <p className={m.facts}>
          <span className={m.fact}>
            {fit}% {t("fit")}
          </span>
          {place && (
            <span className={m.fact}>
              €{place.price}
              {t("/month")} · {place.area}
            </span>
          )}
        </p>
      </motion.div>

      <motion.form
        className={m.compose}
        {...rise(2.6)}
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onSend(text.trim());
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("Say hi to {name}", { name: them.name })}
          aria-label={t("Say hi to {name}", { name: them.name })}
          maxLength={2000}
        />
        <IconButton
          type="submit"
          variant="outline"
          label={t("Send")}
          icon={<Send />}
          disabled={!text.trim()}
        />
      </motion.form>

      <motion.div
        className={m.starters}
        role="group"
        aria-label={t("Quick starters")}
        {...rise(2.85)}
      >
        {starters.map((s) => (
          <Chip key={s} onClick={() => onSend(s)}>
            {s}
          </Chip>
        ))}
      </motion.div>

      <motion.button
        type="button"
        className={m.later}
        onClick={onClose}
        {...rise(3.1)}
      >
        {t("Keep swiping")}
      </motion.button>
    </div>
  );
}
