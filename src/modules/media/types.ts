/** Mirrors `modules::media::model::MediaState`. */
export type PlaybackStatus = "playing" | "paused" | "stopped";

export interface MediaState {
  app: string;
  title: string;
  artist: string;
  album: string;
  status: PlaybackStatus;
  canToggle: boolean;
  canNext: boolean;
  canPrevious: boolean;
  /** The player accepts a new position. */
  canSeek: boolean;
  positionMs: number;
  durationMs: number;
  positionAtMs: number;
  artwork: string | null;
}

/** Mirrors `modules::media::model::MediaAction`. */
export type MediaAction = "togglePlayPause" | "next" | "previous" | { seek: number };
