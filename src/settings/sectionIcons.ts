import { Bell, LayoutGrid, MousePointerClick, Move, Music2, Palette, PanelsTopLeft, RectangleEllipsis, RectangleHorizontal, Settings2, Sparkles, type LucideIcon } from "lucide-react";

/** Lucide icon named by a settings section (Rust sends the name). Unknown names get a gear. */
const ICONS: Record<string, LucideIcon> = {
  palette: Palette,
  "rectangle-horizontal": RectangleHorizontal,
  sparkles: Sparkles,
  "panels-top-left": PanelsTopLeft,
  "mouse-pointer-click": MousePointerClick,
  move: Move,
  bell: Bell,
  "layout-grid": LayoutGrid,
  music: Music2,
  "rectangle-ellipsis": RectangleEllipsis,
};

export function sectionIcon(name: string): LucideIcon {
  return ICONS[name] ?? Settings2;
}
