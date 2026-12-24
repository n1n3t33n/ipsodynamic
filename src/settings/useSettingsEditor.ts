import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSettingsSchema, resetSettings, setSetting } from "../core/settings/ipc";
import type { Section, SettingsValues, SettingValue } from "../core/settings/types";
import { useSettingsValues } from "../shell/useSettings";
import { filterSections } from "./model";

/** While a slider is dragged, at most one save every THROTTLE_MS; the last value always wins. */
const THROTTLE_MS = 60;
const ERROR_VISIBLE_MS = 5000;

type Pending = Record<string, SettingValue>;
const keyOf = (section: string, key: string) => `${section}.${key}`;

function withPending(values: SettingsValues, pending: Pending): SettingsValues {
  const merged: SettingsValues = { ...values };
  for (const [path, value] of Object.entries(pending)) {
    const [section, key] = path.split(".");
    merged[section] = { ...merged[section], [key]: value };
  }
  return merged;
}

/** Controller of the settings window: schema, live values, search, throttled saving. */
export function useSettingsEditor() {
  const saved = useSettingsValues();
  const [schema, setSchema] = useState<Section[]>([]);
  const [pending, setPending] = useState<Pending>({});
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timers = useRef(new Map<string, number>());
  const latest = useRef(new Map<string, SettingValue>());

  useEffect(() => {
    getSettingsSchema()
      .then(setSchema)
      .catch((e) => setError(`Impossible de charger les réglages : ${String(e)}`));
    const pendingTimers = timers.current;
    return () => pendingTimers.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), ERROR_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [error]);

  const settle = useCallback((path: string, sent: SettingValue) => {
    if (latest.current.get(path) !== sent) return; // a newer value is on its way
    latest.current.delete(path);
    setPending(({ [path]: _done, ...rest }) => rest);
  }, []);

  const send = useCallback(
    (section: string, key: string, value: SettingValue) => {
      const path = keyOf(section, key);
      setSetting(section, key, value)
        .then(() => settle(path, value))
        .catch((e) => {
          latest.current.delete(path);
          setPending(({ [path]: _failed, ...rest }) => rest);
          setError(`« ${key} » n'a pas été enregistré : ${String(e)}`);
        });
    },
    [settle],
  );

  const change = useCallback(
    (section: string, key: string, value: SettingValue) => {
      const path = keyOf(section, key);
      latest.current.set(path, value);
      setPending((p) => ({ ...p, [path]: value }));
      if (timers.current.has(path)) return; // the trailing send will pick up the latest value
      send(section, key, value);
      const flush = () => {
        timers.current.delete(path);
        const last = latest.current.get(path);
        if (last !== undefined && last !== value) change(section, key, last);
      };
      timers.current.set(path, window.setTimeout(flush, THROTTLE_MS));
    },
    [send],
  );

  const reset = useCallback((section: string | null) => {
    resetSettings(section).catch((e) => setError(`Réinitialisation impossible : ${String(e)}`));
  }, []);

  const values = useMemo(() => withPending(saved, pending), [saved, pending]);
  const visible = useMemo(() => filterSections(schema, query), [schema, query]);
  const searching = query.trim().length > 0;
  const active = visible.find((s) => s.id === activeId) ?? visible[0] ?? null;

  return { schema, values, query, setQuery, searching, visible, active, setActiveId, change, reset, error, dismissError: () => setError(null) };
}

export type SettingsEditor = ReturnType<typeof useSettingsEditor>;
