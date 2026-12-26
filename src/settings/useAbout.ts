import { useCallback, useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { sendAgentTestNotice } from "../modules/agents/ipc";
import { clearClips } from "../modules/clipboard/ipc";

export type ActionStatus = "idle" | "done" | "failed";

/** Controller of the « À propos » page: the app version and the clipboard clean-up. */
export function useAbout() {
  const [version, setVersion] = useState<string | null>(null);
  const [clearStatus, setClearStatus] = useState<ActionStatus>("idle");
  const [testStatus, setTestStatus] = useState<ActionStatus>("idle");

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

  const sendTestNotice = useCallback(() => {
    sendAgentTestNotice()
      .then(() => setTestStatus("done"))
      .catch((e) => {
        console.error("[about] cannot send the test notice", e);
        setTestStatus("failed");
      });
  }, []);

  return { version, clearStatus, clearClipboard, testStatus, sendTestNotice };
}
