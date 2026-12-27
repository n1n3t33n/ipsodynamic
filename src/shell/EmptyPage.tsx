import { Bell } from "lucide-react";
import type { Placement } from "./contents";
import { ICON_LG, ICON_STROKE } from "./icons";
import { TAB_META } from "./TabBar";

/** What an empty page says: where its content will come from. */
const EMPTY_TEXT: Record<Placement, string> = {
  overview: "Rien en cours.",
  media: "Rien en lecture.",
  system: "Les informations système arrivent.",
  drop: "Glissez des fichiers sur l'île pour les garder sous la main.",
  timers: "Aucun minuteur en cours.",
  notes: "La note rapide arrive.",
  apps: "Aucune app épinglée pour l'instant.",
  assistants: "Ajoutez des assistants dans les réglages (section Assistants).",
  agents: "Aucun agent en cours.",
  notifications: "Aucune notification.",
};

/** Display only: the placeholder of a page with nothing to show. `single` = the island has no tabs. */
export function EmptyPage({ page, single }: { page: Placement; single: boolean }) {
  if (single) {
    return <p className="island__hint">Rien en cours. Activez des modules depuis l'icône de la barre des tâches.</p>;
  }
  const Icon = page === "notifications" ? Bell : TAB_META[page].icon;
  return (
    <>
      <Icon className="island__empty-icon" size={ICON_LG} strokeWidth={ICON_STROKE} aria-hidden />
      <p className="island__hint">{EMPTY_TEXT[page]}</p>
    </>
  );
}
