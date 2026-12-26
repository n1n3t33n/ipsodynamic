import { useSyncExternalStore } from "react";
import type { PendingSeek } from "./seek";

/**
 * The last position asked from the bar, shared by everything that reads the media state
 * (player and lyrics), so both jump at the same moment.
 */
let pending: PendingSeek | null = null;
const listeners = new Set<() => void>();

export function setPendingSeek(next: PendingSeek | null): void {
  pending = next;
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function usePendingSeek(): PendingSeek | null {
  return useSyncExternalStore(subscribe, () => pending);
}
