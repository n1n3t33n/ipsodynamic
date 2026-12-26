import { diagnosticLines, type Diagnostics } from "./diagnostics";

/** Small read-out in the window corner; never catches the mouse. */
export function DiagnosticsOverlay({ figures }: { figures: Diagnostics }) {
  return (
    <output className="diagnostics" aria-label="Diagnostic">
      {diagnosticLines(figures).map((line) => (
        <span key={line.split(" ")[0]}>{line}</span>
      ))}
    </output>
  );
}
