/** Bridge to the Rust note module: the text is saved with the settings. */
import { invoke } from "@tauri-apps/api/core";

export const getNote = (): Promise<string> => invoke<string>("get_note");
export const setNote = (text: string): Promise<string> => invoke<string>("set_note", { text });
