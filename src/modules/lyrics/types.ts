/** Mirrors `modules::media::lyrics::Lyrics` (Rust). */
export interface LyricLine {
  timeMs: number;
  /** Empty for an instrumental gap. */
  text: string;
}

export type Lyrics =
  | { kind: "synced"; lines: LyricLine[] }
  | { kind: "plain"; lines: string[] }
  | { kind: "instrumental" }
  | { kind: "missing" };

/** Where the lookup of the current track stands. */
export type LyricsStatus = { kind: "loading" } | { kind: "error" } | { kind: "ready"; lyrics: Lyrics };

/** Settings of the media section that concern lyrics. */
export interface LyricsSettings {
  enabled: boolean;
  lines: "three" | "one";
  offsetMs: number;
  plain: boolean;
  /** A button opens a Genius search when nothing synced was found. */
  searchLink: boolean;
  /** "scroll": the lyrics glide up line by line; "fade": each row cross-fades. */
  motion: "scroll" | "fade";
}
