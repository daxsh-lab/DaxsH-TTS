import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-500/30 bg-amber-500/10 px-6 py-2 text-xs font-medium text-amber-200"
    >
      <div className="mx-auto flex max-w-[1440px] items-center gap-2">
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
        <span>
          Offline mode — your script edits and saved presets remain available locally; an internet connection is needed to synthesize new speech.
        </span>
      </div>
    </div>
  );
}
