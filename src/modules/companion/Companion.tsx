import type { ReactNode } from "react";
import { MOOD_LABEL, type CharacterId, type Mood } from "./mood";
import "./companion.css";

interface Props {
  character: CharacterId;
  mood: Mood;
  /** Small: beside an activity at the closed island's edge. */
  small?: boolean;
}

const EYE_Y = 12.5;
const LEFT_EYE_X = 9.5;
const RIGHT_EYE_X = 14.5;

/** Eyes and mouth say the mood; the body says who it is. */
function Face({ mood }: { mood: Mood }) {
  const eye = (x: number) => {
    switch (mood) {
      case "happy":
        return <path key={x} d={`M${x - 1.6} ${EYE_Y + 0.6} q1.6 -2.2 3.2 0`} className="companion__line" />;
      case "sleepy":
        return <path key={x} d={`M${x - 1.5} ${EYE_Y} h3`} className="companion__line" />;
      case "focus":
        return <ellipse key={x} cx={x} cy={EYE_Y} rx={1.5} ry={1.05} className="companion__eye" />;
      case "alarm":
        return <circle key={x} cx={x} cy={EYE_Y} r={1.9} className="companion__eye" />;
      default:
        return <ellipse key={x} cx={x} cy={EYE_Y} rx={1.3} ry={1.7} className="companion__eye companion__eye--blink" />;
    }
  };
  const mouth =
    mood === "alarm" ? (
      <circle cx={12} cy={16.6} r={1} className="companion__eye" />
    ) : mood === "sleepy" || mood === "focus" ? (
      <path d="M11 16.6 h2" className="companion__line" />
    ) : (
      <path d="M10.4 16 q1.6 1.6 3.2 0" className="companion__line" />
    );
  return (
    <g className="companion__face">
      {eye(LEFT_EYE_X)}
      {eye(RIGHT_EYE_X)}
      {mouth}
    </g>
  );
}

/** Original bodies: a round sprout, a small cloud, a tiny robot. */
const BODIES: Record<CharacterId, ReactNode> = {
  pip: (
    <>
      <path d="M12 4.2 q0.4 -2 2.4 -2.4 q-0.2 2.2 -2.4 2.4 z" className="companion__leaf" />
      <path d="M12 4.5 C17.5 4.5 20 8.6 20 13 C20 17.6 16.6 20.5 12 20.5 C7.4 20.5 4 17.6 4 13 C4 8.6 6.5 4.5 12 4.5 z" className="companion__body" />
    </>
  ),
  nimbus: (
    <path
      d="M7 20 C4.2 20 2.5 18.2 2.5 15.8 C2.5 13.6 4 12 6 11.8 C6.4 8.4 8.9 6 12 6 C15.1 6 17.6 8.4 18 11.8 C20 12 21.5 13.6 21.5 15.8 C21.5 18.2 19.8 20 17 20 z"
      className="companion__body"
    />
  ),
  bolt: (
    <>
      <path d="M12 6.5 V3.8" className="companion__antenna" />
      <circle cx={12} cy={3.2} r={1.3} className="companion__leaf" />
      <rect x={4.5} y={6.5} width={15} height={13.5} rx={4} className="companion__body" />
    </>
  ),
};

/** Display only: the companion, its animation chosen by the mood (see companion.css). */
export function Companion({ character, mood, small = false }: Props) {
  return (
    <span className={`companion companion--${mood}${small ? " companion--small" : ""}`} role="img" aria-label={`Compagnon ${MOOD_LABEL[mood]}`}>
      <svg viewBox="0 0 24 24" className="companion__figure" aria-hidden>
        {BODIES[character]}
        <Face mood={mood} />
      </svg>
      {mood === "sleepy" && (
        <span className="companion__z" aria-hidden>
          z
        </span>
      )}
    </span>
  );
}
