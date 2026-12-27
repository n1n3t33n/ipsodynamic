/** Bridge to the Rust assistants module: the list is checked there (https only). */
import { invoke } from "@tauri-apps/api/core";
import type { Assistant } from "./assistants";

export const getAssistants = (): Promise<Assistant[]> => invoke<Assistant[]>("get_assistants");
export const toggleAssistant = (label: string): Promise<void> => invoke("assistant_toggle", { label });
