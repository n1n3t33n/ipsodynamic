import type { MouseEvent } from "react";
import { Headphones, Speaker } from "lucide-react";
import { ICON_LG, ICON_STROKE } from "../../shell/icons";
import { outputIcon } from "../system/format";
import { useOutputSwitch } from "../system/useOutputSwitch";

/** Player button: the current output's glyph; a click moves to the next output. Hidden with
 *  a single output. */
export function OutputButton() {
  const { current, next, switchNext } = useOutputSwitch();
  if (!current || !next) return null;
  const Icon = outputIcon(current.name) === "headphones" ? Headphones : Speaker;
  const label = `Sortie : ${current.name}. Passer à ${next.name}`;
  const click = (event: MouseEvent) => {
    event.stopPropagation(); // must not collapse the island
    switchNext();
  };
  return (
    <button type="button" className="ui-icon-button media-button media-button--output" aria-label={label} title={label} onClick={click}>
      <Icon size={ICON_LG - 2} strokeWidth={ICON_STROKE} aria-hidden />
    </button>
  );
}
