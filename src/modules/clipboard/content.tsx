import type { IslandContent } from "../../shell/contents";
import { ClipboardPanel } from "./ClipboardViews";
import { CLIPBOARD_PRIORITY, clipboardPanelHeight } from "./history";
import { useClipboard } from "./useClipboard";

/** The clipboard module's contribution: a panel of recent copies, no compact badge. */
export function useClipboardContent(): IslandContent | null {
  const { entries, copiedId, now, copy, remove, clear } = useClipboard();
  if (entries.length === 0) return null;
  return {
    id: "clipboard",
    priority: CLIPBOARD_PRIORITY,
    badge: null,
    panel: (
      <ClipboardPanel entries={entries} copiedId={copiedId} now={now} onCopy={copy} onRemove={remove} onClear={clear} />
    ),
    panelHeight: clipboardPanelHeight(entries.length),
    tab: "drop",
  };
}
