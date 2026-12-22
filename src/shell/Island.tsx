import type { Ref } from "react";
import type { IslandMode } from "../core/types";
import "./island.css";

interface IslandProps {
  islandRef: Ref<HTMLDivElement>;
  mode: IslandMode;
  onClick: () => void;
}

/** Display only: shape and content of the island for the given mode. */
export function Island({ islandRef, mode, onClick }: IslandProps) {
  return (
    <div ref={islandRef} className={`island island--${mode}`} data-mode={mode} onClick={onClick}>
      <span className="island__label">ipsodynamic</span>
      <div className="island__panel" aria-hidden={mode !== "expanded"}>
        <p className="island__title">ipsodynamic</p>
        <p className="island__hint">Aucun module actif pour l'instant.</p>
      </div>
    </div>
  );
}
