import type { ReactNode, Ref } from "react";
import type { IslandMode } from "../core/types";
import "./island.css";

interface IslandProps {
  islandRef: Ref<HTMLDivElement>;
  mode: IslandMode;
  onClick: () => void;
  /** Short live content; when present it stays visible in compact mode. */
  badge?: ReactNode;
  /** Content of the expanded state. */
  panel?: ReactNode;
}

/** Display only: shape of the island; modules provide the content. */
export function Island({ islandRef, mode, onClick, badge, panel }: IslandProps) {
  const active = badge !== undefined && badge !== null;
  return (
    <div
      ref={islandRef}
      className={`island island--${mode}${active ? " island--active" : ""}`}
      data-mode={mode}
      onClick={onClick}
    >
      <span className="island__label">{active ? badge : "ipsodynamic"}</span>
      <div className="island__panel" aria-hidden={mode !== "expanded"}>
        {panel ?? (
          <>
            <p className="island__title">ipsodynamic</p>
            <p className="island__hint">Aucune activité pour l'instant.</p>
          </>
        )}
      </div>
    </div>
  );
}
