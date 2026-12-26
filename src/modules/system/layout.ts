/**
 * Size of the system tab from what it shows (pure), so the island opens at exactly the right
 * height: no empty space, no scroll bar. The CSS in system.css uses the same row heights.
 */
import type { SystemSettings } from "./settings";
import type { AppAudio, SystemState } from "./types";

export type SystemView = "hardware" | "mixer" | "outputs";
export type SliderId = "volume" | "brightness";
export type TileId = "cpu" | "memory" | "battery" | "network";

export const HEADER_PX = 26;
export const SECTION_GAP_PX = 12;
export const SLIDER_ROW_PX = 30;
export const SLIDER_GAP_PX = 6;
export const TILE_ROW_PX = 60;
export const TILE_GAP_PX = 8;
const MIN_TILE_PX = 92;
export const MIXER_ROW_PX = 36;
export const MIXER_GAP_PX = 2;
/** More apps than this scroll inside the mixer, the island stays a sensible height. */
export const MIXER_VISIBLE_ROWS = 5;
export const MIXER_EMPTY_PX = 44;
export const OUTPUT_ROW_PX = 36;
export const OUTPUT_GAP_PX = 2;

/** The island panel's horizontal padding (island.css `.island__panel`). */
export const PANEL_INSET_PX = 56;

export interface SystemLayout {
  view: SystemView;
  header: boolean;
  sliders: SliderId[];
  tiles: TileId[];
  columns: number;
  height: number;
}

const block = (count: number, row: number, gap: number) => (count === 0 ? 0 : count * row + (count - 1) * gap);

/** Tiles per row: every tile on one line when they fit, else the most even split. */
export function tileColumns(tiles: number, contentWidth: number): number {
  if (tiles === 0) return 1;
  const fit = Math.max(1, Math.floor((contentWidth + TILE_GAP_PX) / (MIN_TILE_PX + TILE_GAP_PX)));
  if (fit >= tiles) return tiles;
  const rows = Math.ceil(tiles / fit);
  return Math.ceil(tiles / rows);
}

export function sliderIds(state: SystemState, settings: SystemSettings): SliderId[] {
  const ids: SliderId[] = [];
  if (state.volume) ids.push("volume");
  if (settings.showBrightness && state.brightness !== null) ids.push("brightness");
  return ids;
}

export function tileIds(state: SystemState, settings: SystemSettings): TileId[] {
  const ids: TileId[] = [];
  if (settings.showCpu) ids.push("cpu");
  if (settings.showMemory) ids.push("memory");
  if (settings.showBattery && state.battery) ids.push("battery");
  if (settings.showNetwork) ids.push("network");
  return ids;
}

/** The apps the mixer lists (silent ones can be hidden). */
export function mixerApps(apps: readonly AppAudio[], silent: boolean): AppAudio[] {
  return silent ? [...apps] : apps.filter((a) => a.active);
}

/** Visible mixer rows: more scroll inside the mixer. */
export function mixerRows(count: number): number {
  return Math.min(count, MIXER_VISIBLE_ROWS);
}

/** The views the switch offers (the hardware view is always there). */
export function availableViews(settings: SystemSettings): SystemView[] {
  const views: SystemView[] = ["hardware"];
  if (settings.showMixer) views.push("mixer");
  if (settings.showOutputs) views.push("outputs");
  return views;
}

export interface SystemCounts {
  mixer: number;
  outputs: number;
}

export function systemLayout(
  state: SystemState,
  settings: SystemSettings,
  wanted: SystemView,
  counts: SystemCounts,
  islandWidth: number,
): SystemLayout {
  const views = availableViews(settings);
  const view: SystemView = views.includes(wanted) ? wanted : "hardware";
  const header = views.length > 1 || settings.showPeak;
  const top = header ? HEADER_PX + SECTION_GAP_PX : 0;
  if (view === "outputs") {
    const body = block(Math.max(1, counts.outputs), OUTPUT_ROW_PX, OUTPUT_GAP_PX);
    return { view, header, sliders: [], tiles: [], columns: 1, height: top + body };
  }
  if (view === "mixer") {
    const rows = mixerRows(counts.mixer);
    const body = rows === 0 ? MIXER_EMPTY_PX : block(rows, MIXER_ROW_PX, MIXER_GAP_PX);
    return { view, header, sliders: [], tiles: [], columns: 1, height: top + body };
  }
  const sliders = sliderIds(state, settings);
  const tiles = tileIds(state, settings);
  const columns = tileColumns(tiles.length, islandWidth - PANEL_INSET_PX);
  const sliderBlock = block(sliders.length, SLIDER_ROW_PX, SLIDER_GAP_PX);
  const tileBlock = block(Math.ceil(tiles.length / columns), TILE_ROW_PX, TILE_GAP_PX);
  const between = sliderBlock > 0 && tileBlock > 0 ? SECTION_GAP_PX : 0;
  const body = sliderBlock + between + tileBlock;
  return { view, header, sliders, tiles, columns, height: body === 0 ? 0 : top + body };
}
