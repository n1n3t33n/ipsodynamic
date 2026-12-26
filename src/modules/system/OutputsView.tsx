import { Check, Headphones, Speaker } from "lucide-react";
import { ICON_MD, ICON_STROKE } from "../../shell/icons";
import { outputIcon } from "./format";
import { useListRefresh, type SystemController } from "./useSystem";

const iconProps = { size: ICON_MD, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;

/** The audio outputs: a click makes one the default for every app. */
export function OutputsView({ system }: { system: SystemController }) {
  useListRefresh(system.refreshOutputs);
  if (system.outputs.length === 0) {
    return <p className="system-mixer__empty">Recherche des sorties audio…</p>;
  }
  return (
    <ul className="system-outputs" role="radiogroup" aria-label="Sortie audio">
      {system.outputs.map((output) => {
        const Icon = outputIcon(output.name) === "headphones" ? Headphones : Speaker;
        return (
          <li key={output.id}>
            <button
              type="button"
              role="radio"
              aria-checked={output.default}
              className={`system-output${output.default ? " system-output--on" : ""}`}
              onClick={() => !output.default && system.control({ type: "setOutput", id: output.id })}
            >
              <Icon {...iconProps} />
              <span className="system-output__name">{output.name}</span>
              {output.default && <Check {...iconProps} className="system-output__check" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
