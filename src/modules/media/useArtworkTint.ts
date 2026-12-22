import { useEffect } from "react";
import { dominantColor, readableAccent } from "../../core/color";

const SAMPLE_PX = 24;

/**
 * Shares the current cover with the shell: its colour (for the "Pochette" accent) and the
 * image itself (blurred behind the glass material). Cleared when nothing plays.
 */
export function useArtworkTint(artwork: string | null): void {
  useEffect(() => {
    const root = document.documentElement.style;
    if (!artwork) {
      root.removeProperty("--artwork-accent");
      root.removeProperty("--artwork-image");
      return;
    }
    root.setProperty("--artwork-image", `url("${artwork}")`);
    let live = true;
    const image = new Image();
    image.onload = () => {
      if (!live) return;
      const canvas = document.createElement("canvas");
      canvas.width = SAMPLE_PX;
      canvas.height = SAMPLE_PX;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(image, 0, 0, SAMPLE_PX, SAMPLE_PX);
      const color = dominantColor(context.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data);
      if (color) root.setProperty("--artwork-accent", readableAccent(color));
      else root.removeProperty("--artwork-accent");
    };
    image.onerror = () => console.error("[media] cannot read artwork colour");
    image.src = artwork;
    return () => {
      live = false;
    };
  }, [artwork]);
}
