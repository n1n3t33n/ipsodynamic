import type { IslandContent } from "../../shell/contents";
import { DROP_HINT_HEIGHT, HOVER_PRIORITY, SHELF_PANEL_HEIGHT, SHELF_PRIORITY } from "./shelf";
import { ShelfDropBadge, ShelfDropHint, ShelfPanel } from "./ShelfViews";
import { useShelf } from "./useShelf";

/** The shelf's contribution: a drop badge while dragging, a row of files when not empty. */
export function useShelfContent(): IslandContent | null {
  const { items, hovering, drag, remove, clear, bundle, bundleStatus } = useShelf();
  if (!hovering && items.length === 0) return null;
  const panel =
    items.length > 0 ? <ShelfPanel items={items} onDragOut={drag} onRemove={remove} onClear={clear} onBundle={bundle} bundleStatus={bundleStatus} /> : <ShelfDropHint />;
  return {
    id: "shelf",
    priority: hovering ? HOVER_PRIORITY : SHELF_PRIORITY,
    badge: hovering ? <ShelfDropBadge /> : null,
    panel,
    panelHeight: items.length > 0 ? SHELF_PANEL_HEIGHT : DROP_HINT_HEIGHT,
    tab: "drop",
    count: items.length > 0 ? items.length : undefined,
  };
}
