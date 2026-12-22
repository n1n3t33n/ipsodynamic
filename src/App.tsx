import { useAgentsContent } from "./modules/agents/content";
import { useClipboardContent } from "./modules/clipboard/content";
import { useMediaContent } from "./modules/media/content";
import { useNotificationsContent } from "./modules/notifications/content";
import { useShelfContent } from "./modules/shelf/content";
import { useShortcutsContent } from "./modules/shortcuts/content";
import { useSystemContent } from "./modules/system/content";
import { orderContents, type IslandContent } from "./shell/contents";
import { MotionConfig } from "motion/react";
import { Island } from "./shell/Island";
import { useAppearance } from "./shell/useAppearance";
import { useIsland } from "./shell/useIsland";

export default function App() {
  const { ref, mode, onClick } = useIsland();
  const { reducedMotion } = useAppearance();
  const modules = [
    useMediaContent(),
    useAgentsContent(),
    useShelfContent(),
    useNotificationsContent(),
    useClipboardContent(),
    useSystemContent(),
    useShortcutsContent(),
  ];
  const contents = orderContents(modules.filter((c): c is IslandContent => c !== null));
  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "never"}>
      <Island islandRef={ref} mode={mode} onClick={onClick} contents={contents} reducedMotion={reducedMotion} />
    </MotionConfig>
  );
}
