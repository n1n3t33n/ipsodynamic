import type { CSSProperties, Ref } from "react";
import type { IslandMode } from "../core/types";
import { badgeContent, expandedHeight, type IslandContent } from "./contents";
import "./island.css";

interface IslandProps {
  islandRef: Ref<HTMLDivElement>;
  mode: IslandMode;
  onClick: () => void;
  /** Module contents, already ordered by priority. */
  contents: IslandContent[];
}

/** Display only: shape of the island; modules provide the content. */
export function Island({ islandRef, mode, onClick, contents }: IslandProps) {
  const top = badgeContent(contents);
  const style = { "--island-expanded-h": `${expandedHeight(contents)}px` } as CSSProperties;
  return (
    <div
      ref={islandRef}
      className={`island island--${mode}${top ? " island--active" : ""}`}
      data-mode={mode}
      style={style}
      onClick={onClick}
    >
      <span className="island__label">{top ? top.badge : "ipsodynamic"}</span>
      <div className="island__panel" aria-hidden={mode !== "expanded"}>
        {contents.length > 0 ? (
          contents.map((c) => (
            <section key={c.id} className="island__section" style={{ height: c.panelHeight }}>
              {c.panel}
            </section>
          ))
        ) : (
          <>
            <p className="island__title">ipsodynamic</p>
            <p className="island__hint">Aucune activité pour l'instant.</p>
          </>
        )}
      </div>
    </div>
  );
}
