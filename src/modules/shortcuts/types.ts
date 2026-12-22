/** Mirrors `modules::shortcuts::model::ProjectView`: paths never leave Rust. */
export interface Project {
  id: number;
  name: string;
}

/** Mirrors `ShortcutsState`. */
export interface ShortcutsState {
  active: boolean;
  projects: Project[];
}

/** What a button opens: a listed project, VS Code alone, or a terminal. */
export type ShortcutTarget = { kind: "project"; id: number } | { kind: "editor" } | { kind: "terminal" };
