import { CodeXml, TriangleAlert } from "lucide-react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import type { WidgetResult } from "./sandbox";
import "./widget.css";

export const WIDGET_PANEL_HEIGHT = 40;
const iconProps = { size: ICON_SM, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;

/** Display only: the widget's line in the overview, or its error. */
export function WidgetPanel({ result }: { result: WidgetResult | null }) {
  if (!result) return <p className="widget widget--waiting">Le widget démarre…</p>;
  if (!result.ok) {
    return (
      <p className="widget widget--error" role="status">
        <TriangleAlert {...iconProps} />
        <span>Widget : {result.error}</span>
      </p>
    );
  }
  return (
    <p className="widget" aria-live="polite">
      <CodeXml {...iconProps} />
      <span>{result.text}</span>
    </p>
  );
}

/** Display only: the widget's text on the closed island. */
export function WidgetBadge({ text }: { text: string }) {
  return <span className="widget-badge">{text}</span>;
}
