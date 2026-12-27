import { useAgentsContent } from "./modules/agents/content";
import { useClockContent } from "./modules/clock/content";
import { useClipboardContent } from "./modules/clipboard/content";
import { useLyricsContent } from "./modules/lyrics/content";
import { useMediaContent } from "./modules/media/content";
import { useNotesContent } from "./modules/notes/content";
import { useNotificationsContent } from "./modules/notifications/content";
import { useShelfContent } from "./modules/shelf/content";
import { useShortcutsContent } from "./modules/shortcuts/content";
import { useSystemContent } from "./modules/system/content";
import { useTimersContent } from "./modules/timers/content";
import { MotionConfig } from "motion/react";
import { openSettings } from "./core/settings/ipc";
import { controlMedia } from "./modules/media/ipc";
import { coverBackdrop, useMediaSettings } from "./modules/media/settings";
import { controlSystem } from "./modules/system/ipc";
import { orderContents, signalsOf, type IslandContent } from "./shell/contents";
import { Island } from "./shell/Island";
import { motionPrefs } from "./shell/motion";
import { mutedItems, pillContent, pillIndicators } from "./shell/pill";
import { hideIsland, openQuickMenu } from "./shell/quickMenu";
import { DiagnosticsOverlay } from "./shell/DiagnosticsOverlay";
import { useDiagnostics } from "./shell/useDiagnostics";
import { ShaderBackground } from "./shell/shader/ShaderBackground";
import { useAssistantsContent } from "./modules/assistants/content";
import { useWidgetContent } from "./modules/widget/content";
import { Companion } from "./modules/companion/Companion";
import { useCompanion } from "./modules/companion/useCompanion";
import { useIsland } from "./shell/useIsland";
import { usePillGestures, type GestureTargets } from "./shell/usePillGestures";
import { useEnabledModules } from "./shell/useEnabledModules";
import { useShellSettings } from "./shell/useShellSettings";
import { useTabs } from "./shell/useTabs";

/** Opens the settings window; a failure is logged, the island keeps working. */
const openSettingsWindow = () => {
  openSettings().catch((e) => console.error("[settings] cannot open the window", e));
};

/** Gesture actions that reach a module; a module that is off just logs the refusal. */
const playPause = () => {
  controlMedia("togglePlayPause").catch((e) => console.error("[gestures] play/pause failed", e));
};
const stepVolume = (delta: number) => {
  controlSystem({ type: "stepVolume", delta }).catch((e) => console.error("[gestures] volume failed", e));
};
const toggleMute = () => {
  controlSystem({ type: "toggleMute" }).catch((e) => console.error("[gestures] mute failed", e));
};
const dismiss = () => {
  hideIsland().catch((e) => console.error("[gestures] cannot hide the island", e));
};

export default function App() {
  const { settings, motion } = useShellSettings();
  const { ref, mode, onClick } = useIsland(settings.behavior, settings.position.edge);
  const dnd = settings.behavior.doNotDisturb;
  const menu = () => {
    openQuickMenu(dnd, { playPause, toggleMute, openSettings: openSettingsWindow }).catch((e) => console.error("[menu] cannot open", e));
  };
  const targets: GestureTargets = { island: onClick, playPause, stepVolume, dismiss, menu };
  const gestures = usePillGestures(mode, settings.behavior, targets);
  const enabledModules = useEnabledModules();
  const modules = [
    useMediaContent({ bars: settings.compact.showVisualizer, systemOn: enabledModules.system === true }),
    useLyricsContent(),
    useAgentsContent(),
    useShelfContent(),
    useNotificationsContent(),
    useClipboardContent(),
    useSystemContent(settings.island.expandedWidth),
    useTimersContent(enabledModules.timers === true),
    useNotesContent(enabledModules.notes === true),
    useShortcutsContent(),
    useAssistantsContent(enabledModules.assistants === true),
    useClockContent(enabledModules.system === true),
  ];
  const present = modules.filter((c): c is IslandContent => c !== null);
  const widget = useWidgetContent(signalsOf(present), enabledModules.system === true);
  const contents = orderContents(widget ? [...present, widget] : present);
  const pill = pillContent(contents, settings.compact, mutedItems(settings.behavior));
  const indicators = pillIndicators(contents, settings.compact);
  const cover = coverBackdrop(useMediaSettings(), contents.some((c) => c.id === "media"));
  const tabController = useTabs(contents, enabledModules, settings.tabs, mode, pill);
  // Do not disturb hides the bell's alert; a swipe that dismisses no longer changes tab.
  const tabs = {
    ...tabController,
    inboxAlert: tabController.inboxAlert && !dnd,
    onPanelWheel: settings.behavior.swipeAction === "dismiss" ? () => undefined : tabController.onPanelWheel,
  };
  const diagnostics = useDiagnostics();
  const { mood } = useCompanion(contents, mode === "hover");
  const character = settings.appearance.companion;
  const companion = character === "none" ? undefined : <Companion character={character} mood={mood} />;
  const companionEdge = character !== "none" && settings.appearance.companionBeside ? <Companion character={character} mood={mood} small /> : undefined;
  return (
    <MotionConfig reducedMotion={motion === "full" ? "never" : "always"}>
      <Island
        islandRef={ref}
        mode={mode}
        gestures={gestures}
        contents={contents}
        pill={pill}
        indicators={indicators}
        geometry={settings.island}
        edge={settings.position.edge}
        motionPrefs={motionPrefs(settings.motion, motion)}
        tabs={tabs}
        tabSettings={settings.tabs}
        onOpenSettings={settings.behavior.settingsButton ? openSettingsWindow : undefined}
        cover={cover}
        companion={companion}
        companionEdge={companionEdge}
        background={
          <ShaderBackground settings={settings.appearance} running={!settings.appearance.gpuSaver || mode === "expanded"} animate={motion !== "off"} />
        }
      />
      {diagnostics && <DiagnosticsOverlay figures={diagnostics} />}
    </MotionConfig>
  );
}
