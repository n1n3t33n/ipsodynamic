import { useCallback, useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { clearClips } from "../modules/clipboard/ipc";

export type ClearStatus = "idle" | "done" | "failed";

/** Controller of the « À propos » page: the app version and the clipboard clean-up. */
export function useAbout() {
  const [version, setVersion] = useState<string | null>(null);
  const [clearStatus, setClearStatus] = useState<ClearStatus>("idle");

  useEffect(() => {
    let live = true;
    getVersion()
      .then((v) => live && setVersion(v))
      .catch((e) => console.error("[about] cannot read the version", e));
    return () => {
      live = false;
    };
  }, []);

  const clearClipboard = useCallback(() => {
    clearClips()
      .then(() => setClearStatus("done"))
      .catch((e) => {
        console.error("[about] cannot clear the clipboard history", e);
        setClearStatus("failed");
      });
  }, []);

  return { version, clearStatus, clearClipboard };
}
