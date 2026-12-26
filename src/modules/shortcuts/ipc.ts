/** Bridge to the Rust apps module: targets are checked there, tiles are opened by id. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AppsState } from "./types";

export const getApps = (): Promise<AppsState> => invoke<AppsState>("get_apps");
export const openApp = (id: string): Promise<void> => invoke("apps_open", { id });
export const addApp = (label: string, target: string): Promise<AppsState> => invoke<AppsState>("apps_add", { label, target });
export const removeApp = (id: string): Promise<AppsState> => invoke<AppsState>("apps_remove", { id });
export const reorderApps = (ids: string[]): Promise<AppsState> => invoke<AppsState>("apps_reorder", { ids });
export const resetApps = (): Promise<AppsState> => invoke<AppsState>("apps_reset");

export const onAppsState = (handler: (state: AppsState) => void): Promise<UnlistenFn> =>
  listen<AppsState>("apps:state", (event) => handler(event.payload));
export const onAppsHover = (handler: (hovering: boolean) => void): Promise<UnlistenFn> =>
  listen<boolean>("apps:hover", (event) => handler(event.payload));
export const onAppsRefused = (handler: (reason: string) => void): Promise<UnlistenFn> =>
  listen<string>("apps:refused", (event) => handler(event.payload));
