/** Bridge to the Rust shortcuts module: only ids go back, never paths. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { ShortcutsState, ShortcutTarget } from "./types";

export function getShortcuts(): Promise<ShortcutsState> {
  return invoke<ShortcutsState>("get_shortcuts");
}

export function openShortcut(target: ShortcutTarget): Promise<void> {
  switch (target.kind) {
    case "project":
      return invoke("shortcut_open_project", { id: target.id });
    case "editor":
      return invoke("shortcut_open_editor");
    case "terminal":
      return invoke("shortcut_open_terminal");
  }
}

export function onShortcuts(handler: (state: ShortcutsState) => void): Promise<UnlistenFn> {
  return listen<ShortcutsState>("shortcuts:projects", (event) => handler(event.payload));
}
