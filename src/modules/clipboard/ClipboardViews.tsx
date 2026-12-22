import type { MouseEvent } from "react";
import { entryMeta, visibleEntries } from "./history";
import type { ClipEntry } from "./types";
import "./clipboard.css";

interface PanelProps {
  entries: ClipEntry[];
  copiedId: number | null;
  now: number;
  onCopy: (id: number) => void;
  onRemove: (id: number) => void;
  onClear: () => void;
}

/** Last copies: click one to copy it again. */
export function ClipboardPanel({ entries, copiedId, now, onCopy, onRemove, onClear }: PanelProps) {
  const stop = (event: MouseEvent) => event.stopPropagation(); // must not collapse the island
  return (
    <div className="clip-panel" onClick={stop}>
      <div className="clip-header">
        <span>Presse-papier</span>
        <button type="button" className="clip-link" onClick={onClear}>
          Tout effacer
        </button>
      </div>
      <ul className="clip-list">
        {visibleEntries(entries).map((entry) => (
          <li key={entry.id} className="clip-row">
            <button type="button" className="clip-copy" onClick={() => onCopy(entry.id)} title="Copier à nouveau">
              <span className="clip-copy__text">{entry.preview}</span>
              <span className="clip-copy__meta">
                {entryMeta(entry, now, copiedId)}
              </span>
            </button>
            <button type="button" className="clip-remove" onClick={() => onRemove(entry.id)} aria-label="Oublier cette copie">
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
