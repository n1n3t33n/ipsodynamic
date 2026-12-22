import { Island } from "./shell/Island";
import { useIsland } from "./shell/useIsland";

export default function App() {
  const { ref, mode, onClick } = useIsland();
  return <Island islandRef={ref} mode={mode} onClick={onClick} />;
}
