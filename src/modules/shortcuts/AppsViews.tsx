import { useRef, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AppWindow,
  ArrowLeft,
  Calculator,
  Check,
  CloudSun,
  CodeXml,
  Globe,
  Music2,
  Plus,
  RotateCcw,
  ScanLine,
  Settings,
  SquareTerminal,
  X,
  type LucideIcon,
} from "lucide-react";
import { ICON_SM, ICON_STROKE } from "../../shell/icons";
import { keyboardShift, monogram, moveId, tileHue, tileRowPx, type AppsLayout } from "./apps";
import { useAddForm, useTileDrag, type AppsController } from "./useApps";
import type { AppPreset, PinnedApp, TargetKind } from "./types";
import "./apps.css";

/** Glyphs for the built-in tiles; any other tile shows its initials. */
const GLYPHS: Partial<Record<string, LucideIcon>> = {
  "tool:vscode": CodeXml,
  "tool:terminal": SquareTerminal,
  "ms-settings:": Settings,
  "ms-screenclip:": ScanLine,
  "calculator:": Calculator,
  "spotify:": Music2,
  "msnweather:": CloudSun,
};
const KIND_BADGE: Partial<Record<TargetKind, LucideIcon>> = { web: Globe, file: AppWindow };

const TILE_SPRING = { type: "spring", visualDuration: 0.32, bounce: 0.18 } as const;
const VIEW_SWAP = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const;
const iconProps = { size: ICON_SM, strokeWidth: ICON_STROKE, "aria-hidden": true } as const;

const stop = (event: MouseEvent) => event.stopPropagation(); // clicks must not close the island

interface GlyphProps {
  target: string;
  label: string;
  kind: TargetKind;
  /** The program's own icon, when "real icons" is on. */
  icon?: string;
  small?: boolean;
}

function Glyph({ target, label, kind, icon, small = false }: GlyphProps) {
  if (icon) {
    return (
      <span className="apps-glyph apps-glyph--real" aria-hidden>
        <img src={icon} alt="" draggable={false} />
      </span>
    );
  }
  const Icon = GLYPHS[target.toLowerCase()];
  const Badge = Icon ? undefined : KIND_BADGE[kind];
  return (
    <span className={`apps-glyph${small ? " apps-glyph--small" : ""}`} style={{ "--hue": tileHue(target, label) } as CSSProperties} aria-hidden>
      {Icon ? <Icon size={small ? 11 : 20} strokeWidth={small ? 2 : 1.9} /> : <span className="apps-glyph__letters">{monogram(label)}</span>}
      {Badge && !small && (
        <span className="apps-glyph__badge">
          <Badge size={9} strokeWidth={2.2} />
        </span>
      )}
    </span>
  );
}

/** The Apps page: a grid of pinned tiles, or the "Ajouter" view. */
export function AppsPanel({ apps, layout }: { apps: AppsController; layout: AppsLayout }) {
  const adding = apps.view === "add";
  const hint = apps.error ?? (adding ? "Ajouter une app" : "Glissez pour ranger · déposez un fichier pour l'épingler");
  return (
    <div className="apps" onClick={stop}>
      <div className="apps__header">
        <span className={`apps__hint${apps.error ? " apps__hint--error" : ""}`} role={apps.error ? "alert" : undefined}>
          {hint}
        </span>
        {adding ? (
          <span className="apps__actions">
            <button type="button" className="apps__pill" onClick={apps.reset} title="Remettre les apps de départ">
              <RotateCcw {...iconProps} /> Rétablir
            </button>
            <button type="button" className="apps__pill" onClick={() => apps.setView("grid")}>
              <ArrowLeft {...iconProps} /> Retour
            </button>
          </span>
        ) : (
          <button type="button" className="apps__pill apps__pill--accent" onClick={() => apps.setView("add")}>
            <Plus {...iconProps} /> Ajouter
          </button>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={apps.view}
          className="apps__body"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={VIEW_SWAP}
        >
          {adding ? <AddView apps={apps} /> : <Grid apps={apps} layout={layout} />}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {apps.hovering && (
          <motion.div className="apps__drop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={VIEW_SWAP}>
            <Plus size={18} strokeWidth={ICON_STROKE} aria-hidden />
            Déposez pour épingler
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Grid({ apps, layout }: { apps: AppsController; layout: AppsLayout }) {
  const gridRef = useRef<HTMLUListElement>(null);
  const ids = apps.state.apps.map((a) => a.id);
  const drag = useTileDrag(ids, apps.reorder);
  const byId = new Map(apps.state.apps.map((a) => [a.id, a]));
  const shown = drag.order.map((id) => byId.get(id)).filter((a): a is PinnedApp => a !== undefined);

  if (shown.length === 0) {
    return (
      <div className="apps__empty">
        Aucune app épinglée.
        <button type="button" className="apps__pill" onClick={() => apps.setView("add")}>
          <Plus {...iconProps} /> Ajouter
        </button>
      </div>
    );
  }

  const shift = (app: PinnedApp, event: KeyboardEvent) => {
    const by = keyboardShift(event.key, event.altKey, layout.columns);
    if (by === null) return;
    event.preventDefault();
    event.stopPropagation();
    const next = moveId(ids, app.id, ids.indexOf(app.id) + by);
    if (next.some((id, i) => id !== ids[i])) apps.reorder(next);
  };

  return (
    <ul
      ref={gridRef}
      className={`apps__grid${layout.showLabels ? "" : " apps__grid--bare"}`}
      style={{ "--apps-columns": layout.columns, "--apps-row": `${tileRowPx(layout)}px` } as CSSProperties}
      onWheel={(e) => e.stopPropagation()}
    >
      <AnimatePresence initial={false}>
        {shown.map((app) => (
          <motion.li
            key={app.id}
            data-slot
            layout
            className={`apps__slot${drag.dragging === app.id ? " apps__slot--dragging" : ""}`}
            drag
            dragSnapToOrigin
            dragMomentum={false}
            dragElastic={0.14}
            whileDrag={{ scale: 1.1, zIndex: 3 }}
            onDragStart={() => drag.start(app.id, gridRef.current)}
            onDrag={(_, info) => drag.move(app.id, info.point)}
            onDragEnd={drag.end}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={TILE_SPRING}
          >
            <button
              type="button"
              className={`apps-tile${apps.launched === app.id ? " apps-tile--launched" : ""}${apps.failed === app.id ? " apps-tile--failed" : ""}`}
              onClick={() => !drag.consumeClick() && apps.launch(app.id)}
              onKeyDown={(e) => shift(app, e)}
              title={`${app.label} — ${app.target}`}
              aria-label={`Ouvrir ${app.label}`}
              aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown"
            >
              <Glyph target={app.target} label={app.label} kind={app.kind} icon={app.icon} />
              <span className="apps-tile__label">{app.label}</span>
            </button>
            <button type="button" className="apps-tile__remove" onClick={() => apps.remove(app.id)} aria-label={`Retirer ${app.label}`} title="Retirer">
              <X size={10} strokeWidth={2.4} aria-hidden />
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function PresetChip({ preset, onAdd }: { preset: AppPreset; onAdd: (preset: AppPreset) => void }) {
  return (
    <button type="button" className="apps-chip" disabled={preset.pinned} onClick={() => onAdd(preset)} title={preset.pinned ? "Déjà épinglée" : preset.target}>
      {preset.pinned ? <Check size={11} strokeWidth={2.2} aria-hidden /> : <Glyph target={preset.target} label={preset.label} kind={preset.kind} small />}
      {preset.label}
    </button>
  );
}

function AddView({ apps }: { apps: AppsController }) {
  const form = useAddForm(apps.add);
  const keys = (event: KeyboardEvent) => {
    event.stopPropagation(); // typing must not reach the island's own keys
    if (event.key === "Escape") apps.setView("grid");
  };
  return (
    <div className="apps-add">
      <div className="apps-add__presets" aria-label="Suggestions">
        {apps.state.presets.map((p) => (
          <PresetChip key={p.target} preset={p} onAdd={apps.addPreset} />
        ))}
      </div>
      <form className="apps-add__form" onSubmit={form.submit} onKeyDown={keys}>
        <input
          className="apps-add__input apps-add__input--name"
          value={form.label}
          onChange={(e) => form.setLabel(e.target.value)}
          placeholder="Nom (facultatif)"
          aria-label="Nom de l'app"
          maxLength={24}
        />
        <input
          className="apps-add__input"
          value={form.target}
          onChange={(e) => form.setTarget(e.target.value)}
          placeholder="https://…, ms-settings: ou C:\…\App.exe"
          aria-label="Adresse, lien d'app ou fichier"
          spellCheck={false}
          required
        />
        <button type="submit" className="apps-add__submit" disabled={form.busy || !form.target.trim()}>
          Épingler
        </button>
      </form>
    </div>
  );
}
