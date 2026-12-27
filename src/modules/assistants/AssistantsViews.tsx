import type { CSSProperties, MouseEvent } from "react";
import { monogram, tileHue } from "../shortcuts/apps";
import { ASSISTANT_COLUMNS, shortAddress } from "./assistants";
import type { AssistantsController } from "./useAssistants";
import "../shortcuts/apps.css";
import "./assistants.css";

const stop = (event: MouseEvent) => event.stopPropagation(); // clicks must not close the island

/** Display only: a tile per assistant; a click opens or hides its drawer. */
export function AssistantsPanel({ assistants }: { assistants: AssistantsController }) {
  const hint = assistants.error ? `Impossible d'ouvrir : ${assistants.error}` : "Un clic ouvre le tiroir, un autre le cache.";
  return (
    <div className="assistants" onClick={stop}>
      <p className={`apps__hint${assistants.error ? " apps__hint--error" : ""}`} aria-live="polite">
        {hint}
      </p>
      <ul className="assistants__grid" style={{ "--columns": ASSISTANT_COLUMNS } as CSSProperties}>
        {assistants.list.map((a) => (
          <li key={a.label}>
            <button type="button" className="apps-tile" title={shortAddress(a.url)} onClick={() => assistants.toggle(a.label)}>
              <span className="apps-glyph" style={{ "--hue": tileHue(a.url, a.name) } as CSSProperties} aria-hidden>
                <span className="assistants__monogram">{monogram(a.name)}</span>
              </span>
              <span className="apps-tile__label">{a.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
