import type { DragEvent, MouseEvent } from "react";
import { ArrowDownToLine, FileArchive, X } from "lucide-react";
import { ICON_MD, ICON_SM, ICON_STROKE } from "../../shell/icons";
import { bundleLabel, kindLabel, shelfTitle, tileTitle, type BundleStatus } from "./shelf";
import type { ShelfItem } from "./types";
import "./shelf.css";

/** Compact badge while a file is dragged over the island. */
export function ShelfDropBadge() {
  return (
    <span className="shelf-drop">
      <ArrowDownToLine size={ICON_MD} strokeWidth={ICON_STROKE} aria-hidden />
      Déposer sur l'étagère
    </span>
  );
}

export function ShelfDropHint() {
  return <p className="shelf-hint">Relâche pour garder le fichier ici.</p>;
}

interface PanelProps {
  items: ShelfItem[];
  onDragOut: (id: number) => void;
  onRemove: (id: number) => void;
  onClear: () => void;
  onBundle: () => void;
  bundleStatus: BundleStatus;
}

/** Files kept at hand: drag a tile out to copy the file elsewhere. */
export function ShelfPanel({ items, onDragOut, onRemove, onClear, onBundle, bundleStatus }: PanelProps) {
  const stop = (event: MouseEvent) => event.stopPropagation(); // must not collapse the island
  const startDrag = (id: number) => (event: DragEvent) => {
    event.preventDefault(); // the native drag (Rust) replaces the browser one
    onDragOut(id);
  };
  return (
    <div className="shelf-panel" onClick={stop}>
      <div className="shelf-header">
        <span>{shelfTitle(items.length)}</span>
        <span className="shelf-actions">
          <button
            type="button"
            className={`shelf-link${bundleStatus === "failed" ? " shelf-link--failed" : ""}`}
            onClick={onBundle}
            disabled={bundleStatus === "busy"}
            title="Regrouper l'étagère dans un ZIP, dans Téléchargements"
            aria-live="polite"
          >
            <FileArchive size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
            {bundleLabel(bundleStatus)}
          </button>
          <button type="button" className="shelf-link" onClick={onClear}>
            Vider
          </button>
        </span>
      </div>
      <ul className="shelf-tiles">
        {items.map((item) => (
          <li
            key={item.id}
            className={`shelf-tile${item.missing ? " shelf-tile--missing" : ""}`}
            draggable={!item.missing}
            onDragStart={startDrag(item.id)}
            title={tileTitle(item)}
          >
            <span className="shelf-tile__kind">{kindLabel(item)}</span>
            <span className="shelf-tile__name">{item.name}</span>
            <button type="button" className="shelf-tile__remove" onClick={() => onRemove(item.id)} aria-label="Retirer de l'étagère" title="Retirer">
              <X size={12} strokeWidth={2} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
