import type { MouseEvent } from "react";
import { Check, CodeXml, SquareTerminal, type LucideIcon } from "lucide-react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import { targetKey } from "./shortcuts";
import type { Project, ShortcutTarget } from "./types";
import "./shortcuts.css";

interface PanelProps {
  projects: Project[];
  opened: string | null;
  error: string | null;
  onOpen: (target: ShortcutTarget) => void;
}

const OPENED_LABEL = "Ouvert";
const iconProps = { size: ICON_SM, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;

interface ToolProps {
  target: ShortcutTarget;
  label: string;
  icon: LucideIcon;
  opened: string | null;
  onOpen: PanelProps["onOpen"];
}

function ToolButton({ target, label, icon: Icon, opened, onOpen }: ToolProps) {
  const done = opened === targetKey(target);
  return (
    <button type="button" className={`sc-tool${done ? " sc-done" : ""}`} onClick={() => onOpen(target)}>
      {done ? <Check {...iconProps} /> : <Icon {...iconProps} />}
      {done ? OPENED_LABEL : label}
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
          <ToolButton target={{ kind: "editor" }} label="VS Code" icon={CodeXml} opened={opened} onOpen={onOpen} />
          <ToolButton target={{ kind: "terminal" }} label="Terminal" icon={SquareTerminal} opened={opened} onOpen={onOpen} />
        </span>
      </div>
      {projects.length > 0 && (
        <ul className="sc-grid">
          {projects.map((project) => {
            const target: ShortcutTarget = { kind: "project", id: project.id };
            const done = opened === targetKey(target);
            return (
              <li key={project.id}>
                <button type="button" className={`sc-chip${done ? " sc-done" : ""}`} onClick={() => onOpen(target)} title={`Ouvrir ${project.name} dans VS Code`}>
                  {done && <Check {...iconProps} />}
                  <span className="sc-chip__name">{done ? OPENED_LABEL : project.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
