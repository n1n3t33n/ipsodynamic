/** One assistant of the tab, as Rust checked it; `label` names its drawer window. */
export interface Assistant {
  name: string;
  url: string;
  label: string;
}

export const ASSISTANTS_PRIORITY = 0;
export const ASSISTANT_COLUMNS = 4;
const ROW_PX = 62;
const ROW_GAP_PX = 8;
const HINT_PX = 22;

/** Height of the tab: a hint line, then the rows of tiles it really has. */
export function assistantsPanelHeight(count: number): number {
  const rows = Math.max(1, Math.ceil(count / ASSISTANT_COLUMNS));
  return HINT_PX + ROW_GAP_PX + rows * ROW_PX + (rows - 1) * ROW_GAP_PX;
}

/** The site's name without "https://" and "www.", for a tooltip. */
export function shortAddress(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}
