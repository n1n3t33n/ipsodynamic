import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./fonts.css";
import "./fontsExtra.css";
import "./shell/theme.css";

/** One bundle, two windows: the label chosen in Rust decides which view loads. */
const SETTINGS_LABEL = "settings";
const View = lazy(() => (getCurrentWindow().label === SETTINGS_LABEL ? import("./settings/SettingsApp") : import("./App")));

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      <View />
    </Suspense>
  </React.StrictMode>,
);
