/** Mirrors `modules::shortcuts::model::TargetKind`. */
export type TargetKind = "tool" | "web" | "protocol" | "file";

/** Mirrors `AppView`: one tile of the grid. */
export interface PinnedApp {
  id: string;
  label: string;
  target: string;
  kind: TargetKind;
}

/** Mirrors `PresetView`: a ready-made tile offered by the "Ajouter" view. */
export interface AppPreset {
  label: string;
  target: string;
  kind: TargetKind;
  pinned: boolean;
}

/** Mirrors `AppsState`. */
export interface AppsState {
  active: boolean;
  apps: PinnedApp[];
  presets: AppPreset[];
}
