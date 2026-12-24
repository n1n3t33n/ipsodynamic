import { MousePointerClick, Palette, RectangleHorizontal, Settings2, Sparkles, type LucideIcon } from "lucide-react";

/** Lucide icon named by a settings section (Rust sends the name). Unknown names get a gear. */
const ICONS: Record<string, LucideIcon> = {
  palette: Palette,
  "rectangle-horizontal": RectangleHorizontal,
  sparkles: Sparkles,
  "mouse-pointer-click": MousePointerClick,
};

export function sectionIcon(name: string): LucideIcon {
  return ICONS[name] ?? Settings2;
}
