import { useState } from "react";
import { Info, Search, X } from "lucide-react";
import { MotionConfig } from "motion/react";
import { ICON_MD, ICON_SM, ICON_STROKE } from "../shell/icons";
import { useShellSettings } from "../shell/useShellSettings";
import { AboutPage } from "./AboutPage";
import { ConfirmButton } from "./ConfirmButton";
import { ErrorBoundary } from "./ErrorBoundary";
import { sectionIcon } from "./sectionIcons";
import { SettingsSection } from "./SettingsSection";
import { useSettingsEditor } from "./useSettingsEditor";
import "./settings.css";

/** The settings window: a sidebar of sections, a search, and live-applied controls. */
export default function SettingsApp() {
  const { motion } = useShellSettings(); // the window wears the chosen material too
  const editor = useSettingsEditor();
  const [aboutOpen, setAboutOpen] = useState(false);
  const showAbout = aboutOpen && !editor.searching;
  const shown = showAbout ? [] : editor.searching ? editor.visible : editor.active ? [editor.active] : [];

  return (
    <MotionConfig reducedMotion={motion === "full" ? "never" : "always"}>
      <div className="st-app">
        <aside className="st-sidebar">
          <p className="st-brand">Réglages</p>
          <label className="st-search">
            <Search size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
            <input
              type="search"
              placeholder="Rechercher un réglage"
              aria-label="Rechercher un réglage"
              value={editor.query}
              onChange={(e) => editor.setQuery(e.target.value)}
            />
          </label>
          <nav aria-label="Sections">
            <ul className="st-nav">
              {editor.schema.map((section) => {
                const Icon = sectionIcon(section.icon);
                const current = !editor.searching && !aboutOpen && editor.active?.id === section.id;
                return (
                  <li key={section.id}>
                    <button
                      type="button"
                      className={`st-nav__item${current ? " st-nav__item--current" : ""}`}
                      aria-current={current ? "page" : undefined}
                      onClick={() => {
                        editor.setQuery("");
                        setAboutOpen(false);
                        editor.setActiveId(section.id);
                      }}
                    >
                      <Icon size={ICON_MD} strokeWidth={ICON_STROKE} aria-hidden />
                      {section.label}
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  className={`st-nav__item${showAbout ? " st-nav__item--current" : ""}`}
                  aria-current={showAbout ? "page" : undefined}
                  onClick={() => {
                    editor.setQuery("");
                    setAboutOpen(true);
                  }}
                >
                  <Info size={ICON_MD} strokeWidth={ICON_STROKE} aria-hidden />
                  À propos
                </button>
              </li>
            </ul>
          </nav>
          <ConfirmButton
            className="st-sidebar__reset"
            label="Tout rétablir par défaut"
            confirmLabel="Cliquer encore pour confirmer"
            onConfirm={() => editor.reset(null)}
          />
        </aside>

        <main className="st-main">
          {showAbout && (
            <ErrorBoundary>
              <AboutPage values={editor.values} />
            </ErrorBoundary>
          )}
          {shown.map((section) => (
            <ErrorBoundary key={section.id}>
              <SettingsSection
                section={section}
                values={editor.values[section.id] ?? {}}
                searching={editor.searching}
                onChange={editor.change}
                onReset={editor.reset}
              />
            </ErrorBoundary>
          ))}
          {editor.searching && shown.length === 0 && (
            <p className="st-empty">Aucun réglage ne correspond à « {editor.query.trim()} ».</p>
          )}
          {!editor.searching && editor.schema.length === 0 && !editor.error && <p className="st-empty">Chargement des réglages…</p>}
        </main>

        {editor.error && (
          <div className="st-toast" role="alert">
            <span>{editor.error}</span>
            <button type="button" className="st-toast__close" aria-label="Fermer le message" onClick={editor.dismissError}>
              <X size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
            </button>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
