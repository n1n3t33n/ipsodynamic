import type { SettingsValues } from "../core/settings/types";
import { shortcutGuide, statusLines } from "./about";
import { ConfirmButton } from "./ConfirmButton";
import { useAbout, type ClearStatus } from "./useAbout";

const CLEAR_MESSAGE: Record<ClearStatus, string | null> = {
  idle: null,
  done: "Historique effacé.",
  failed: "Impossible d'effacer : le module Presse-papiers est peut-être arrêté.",
};

/** « À propos »: version, what is on, the shortcuts as set up now, and clean-ups. */
export function AboutPage({ values }: { values: SettingsValues }) {
  const about = useAbout();
  const message = CLEAR_MESSAGE[about.clearStatus];
  return (
    <section className="st-section" aria-labelledby="title-about">
      <header className="st-section__header">
        <h2 id="title-about">À propos</h2>
      </header>

      <div className="st-group">
        <h3 className="st-group__title">ipsodynamic {about.version ? `v${about.version}` : ""}</h3>
        <div className="st-group__rows">
          {statusLines(values).map((line) => (
            <div key={line} className="st-row">
              <div className="st-row__text">
                <span className="st-row__label">{line}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="st-group">
        <h3 className="st-group__title">Raccourcis et gestes</h3>
        <dl className="st-group__rows st-shortcuts">
          {shortcutGuide(values).map((line) => (
            <div key={line.keys} className="st-row">
              <dt className="st-row__label">{line.keys}</dt>
              <dd className="st-row__help">{line.action}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="st-group">
        <h3 className="st-group__title">Données</h3>
        <div className="st-group__rows">
          <div className="st-row">
            <div className="st-row__text">
              <span className="st-row__label">Historique du presse-papiers</span>
              <p className="st-row__help" aria-live="polite">
                {message ?? "Efface tous les textes copiés gardés par l’île."}
              </p>
            </div>
            <div className="st-row__control">
              <ConfirmButton label="Tout effacer" confirmLabel="Cliquer encore pour confirmer" onConfirm={about.clearClipboard} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
