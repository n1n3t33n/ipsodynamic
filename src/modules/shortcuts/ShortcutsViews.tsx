import type { MouseEvent } from "react";
import { targetKey } from "./shortcuts";
import type { Project, ShortcutTarget } from "./types";
import "./shortcuts.css";

interface PanelProps {
  projects: Project[];
  opened: string | null;
  error: string | null;
  onOpen: (target: ShortcutTarget) => void;
}

function ToolButton({ target, label, opened, onOpen }: { target: ShortcutTarget; label: string; opened: string | null; onOpen: PanelProps["onOpen"] }) {
  const done = opened === targetKey(target);
  return (
    <button type="button" className="sc-tool" onClick={() => onOpen(target)}>
      {done ? "Ouvert ✓" : label}
    </button>
  );
}

/** Projects open in VS Code; VS Code and a terminal one click away. */
export function ShortcutsPanel({ projects, opened, error, onOpen }: PanelProps) {
  const stop = (event: MouseEvent) => event.stopPropagation(); // must not collapse the island
  return (
    <div className="sc-panel" onClick={stop}>
      <div className="sc-header">
        <span className={error ? "sc-error" : undefined}>{error ?? "Raccourcis"}</span>
        <span className="sc-tools">
          <ToolButton target={{ kind: "editor" }} label="VS Code" opened={opened} onOpen={onOpen} />
          <ToolButton target={{ kind: "terminal" }} label="Terminal" opened={opened} onOpen={onOpen} />
        </span>
      </div>
      {projects.length > 0 && (
        <ul className="sc-grid">
          {projects.map((project) => {
            const target: ShortcutTarget = { kind: "project", id: project.id };
            const done = opened === targetKey(target);
            return (
              <li key={project.id}>
                <button type="button" className="sc-chip" onClick={() => onOpen(target)} title={`Ouvrir ${project.name} dans VS Code`}>
                  {done ? "Ouvert ✓" : project.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
