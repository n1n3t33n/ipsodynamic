/** Typed bridge for settings. Values are validated again in Rust before being saved. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { Section, SettingsValues, SettingValue } from "./types";

const CHANGED_EVENT = "settings:changed";

export const getSettingsSchema = () => invoke<Section[]>("get_settings_schema");
export const getSettings = () => invoke<SettingsValues>("get_settings");
export const setSetting = (section: string, key: string, value: SettingValue) =>
  invoke<SettingsValues>("set_setting", { section, key, value });
export const resetSettings = (section: string | null) => invoke<SettingsValues>("reset_settings", { section });
export const openSettings = () => invoke<void>("open_settings");

export function onSettingsChange(handler: (values: SettingsValues) => void): Promise<UnlistenFn> {
  return listen<SettingsValues>(CHANGED_EVENT, (event) => handler(event.payload));
}
