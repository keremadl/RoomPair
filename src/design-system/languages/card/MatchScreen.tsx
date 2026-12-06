"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "motion/react";
import { Send, X } from "@/design-system/icons";
import { Chip } from "@/design-system/components/Chip/Chip";
import { IconButton } from "@/design-system/components/IconButton/IconButton";
import { VisuallyHidden } from "@/design-system/components/VisuallyHidden/VisuallyHidden";
import {
  motionTokens,
  springTransition,
} from "@/design-system/components/Motion/Motion";
import { useText } from "@/design-system/text/TextProvider";
import m from "./match.module.css";

export type MatchPerson = { name: string; age?: number; photo: string };

/**
 * The title over two lines with the photos between them: every word but the
 * last on the first line, the last word on the second ("Team" / "up!",
 * "Takım" / "ol!"). The first line drifts in by word, or by letter when it
 * is a single word.
 */
function splitTitle(title: string) {
  const words = title.trim().split(/\s+/);
  const top = words.length > 1 ? words.slice(0, -1) : words;
  const bottom = words.length > 1 ? words.at(-1)! : "";
  return {
    top: top.length > 1 ? top : Array.from(top[0] ?? ""),
    joinTop: top.length > 1 ? " " : "",
    bottom: Array.from(bottom),
  };
}

/**
 * The full-screen "Team up!" moment after a mutual like: one deep field in
 * the palette's colour and big display type, split over two lines. The
 * first line drifts together, the second is revealed letter by letter, then
 * the two of you arrive as tilted photo prints between the lines, which make
 * room for them. A quiet line, the message box and the quick starters
 * follow. Every time comes from the motion tokens (reduced motion shows it
 * all at once). Put it in a full-screen Dialog for focus handling and Escape.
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
  const still = tk.reveal === 0;
  const title = t("Team up!");
  const lines = splitTitle(title);

  // The sequence, in seconds, all from tokens (0 under reduced motion).
  const start = tk.base * 0.5; // once the field has faded in
  const second = start + tk.drift * 0.6;
  const prints =
    second +
    Math.max(0, lines.bottom.length - 1) * tk.letter +
    tk.reveal * 0.4;
  const after = prints + tk.print.duration * 0.45;
  const at = (i: number) => after + i * tk.letter;

  // Before the prints arrive the two lines sit together in the middle of the
  // space kept for the photos; then they spring apart to make room. Measured
  // before the first paint, moved with transforms only.
  const slot = useRef<HTMLSpanElement>(null);
  const topY = useMotionValue(0);
  const bottomY = useMotionValue(0);
  useLayoutEffect(() => {
    if (still || !slot.current) return;
    const half = slot.current.offsetHeight / 2;
    topY.set(half);
    bottomY.set(-half);
    // A beat after the first print, so the photos lead and the type follows.
    const spring = springTransition(tk.print, prints + tk.letter);
    const a = animate(topY, 0, spring);
    const b = animate(bottomY, 0, spring);
    return () => {
      a.stop();
      b.stop();
    };
    // Runs once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drift = (i: number, n: number) => ({
    initial: still
      ? false
      : {
          opacity: 0,
          // From apart: the outermost words start driftEm out, the inner
          // ones less, so the line closes up evenly.
          x: `${n > 1 ? ((2 * i - (n - 1)) / (n - 1)) * tk.driftEm : 0}em`,
        },
    animate: { opacity: 1, x: "0em" },
    transition: {
      x: { duration: tk.drift, ease: tk.ease, delay: start },
      opacity: { duration: tk.drift * 0.5, ease: tk.ease, delay: start },
    },
  });
  const letter = (i: number) => ({
    initial: still ? false : { opacity: 0, y: "0.12em", scale: 1.08 },
    animate: { opacity: 1, y: "0em", scale: 1 },
    transition: {
      duration: tk.reveal,
      ease: tk.ease,
      delay: second + i * tk.letter,
    },
  });
  const print = (side: -1 | 1) => ({
    initial: still
      ? false
      : { opacity: 0, x: side * tk.printFrom, rotate: side * 18 },
    animate: { opacity: 1, x: 0, rotate: 0 },
    transition: {
      ...springTransition(tk.print, prints + (side > 0 ? tk.letter : 0)),
      opacity: {
        duration: tk.reveal * 0.5,
        ease: tk.ease,
        delay: prints + (side > 0 ? tk.letter : 0),
      },
    },
  });
  const rise = (i: number) => ({
    initial: still ? false : { opacity: 0, y: tk.rise },
    animate: { opacity: 1, y: 0 },
    transition: { duration: tk.reveal, ease: tk.ease, delay: at(i) },
  });

  return (
    <div className={m.screen}>
      <IconButton
        className={m.close}
        variant="outline"
        label={t("Keep swiping")}
        icon={<X />}
        onClick={onClose}
      />

      <h2 className={m.hero}>
        <VisuallyHidden>{title}</VisuallyHidden>
        <motion.span className={m.line} style={{ y: topY }} aria-hidden="true">
          {lines.top.map((unit, i) => (
            <motion.span
              key={i}
              className={m.unit}
              {...drift(i, lines.top.length)}
            >
              {unit}
              {i < lines.top.length - 1 && lines.joinTop}
            </motion.span>
          ))}
        </motion.span>
        <span ref={slot} className={m.prints} aria-hidden="true">
          <motion.span className={m.print} data-side="you" {...print(-1)}>
            <span className={m.tilt}>
              <img src={you.photo} alt="" />
            </span>
          </motion.span>
          <motion.span className={m.print} data-side="them" {...print(1)}>
            <span className={m.tilt}>
              <img src={them.photo} alt="" />
            </span>
          </motion.span>
        </span>
        {lines.bottom.length > 0 && (
          <motion.span
            className={m.line}
            style={{ y: bottomY }}
            aria-hidden="true"
          >
            {lines.bottom.map((ch, i) => (
              <motion.span key={i} className={m.unit} {...letter(i)}>
                {ch}
              </motion.span>
            ))}
          </motion.span>
        )}
      </h2>

      <div className={m.foot}>
        <motion.div className={m.lead} {...rise(0)}>
          <p>
            {t("You and {name} both want to live together.", {
              name: them.name,
            })}
          </p>
          <p className={m.facts}>
            <span>
              {fit}% {t("fit")}
            </span>
            {place && (
              <>
                <span aria-hidden="true"> · </span>
                <span>
                  €{place.price}
                  {t("/month")} · {place.area}
                </span>
              </>
            )}
          </p>
        </motion.div>

        <motion.form
          className={m.compose}
          {...rise(1)}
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
            className={m.send}
            label={t("Send")}
            icon={<Send />}
            disabled={!text.trim()}
          />
        </motion.form>

        <div
          className={m.starters}
          role="group"
          aria-label={t("Quick starters")}
        >
          {starters.map((s, i) => (
            <motion.span key={s} className={m.starter} {...rise(2 + i)}>
              <Chip onClick={() => onSend(s)}>{s}</Chip>
            </motion.span>
          ))}
        </div>
      </div>
    </div>
  );
}
