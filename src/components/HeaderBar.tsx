import { RotateCcw } from "lucide-react";
import { PWAInstallButton } from "./PWAInstallButton";

export type StudioView = "script" | "takes";

interface HeaderBarProps {
  activeView: StudioView;
  onChangeView: (view: StudioView) => void;
  takesCount: number;
  isDefaultScript: boolean;
  onRestoreDefault: () => void;
}

export function HeaderBar({
  activeView,
  onChangeView,
  takesCount,
  isDefaultScript,
  onRestoreDefault,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0E14]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onChangeView("script");
          }}
          className="font-display text-lg font-semibold tracking-tight text-[#F3F5F9] whitespace-nowrap shrink-0"
        >
          DaxsH TTS
        </a>

        <nav
          aria-label="Studio workspace"
          className="flex items-center gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onChangeView("script")}
            className={`relative py-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
              activeView === "script"
                ? "text-[#F3F5F9]"
                : "text-[#8B95A7] hover:text-[#E8ECF2]"
            }`}
          >
            Script
            {activeView === "script" && (
              <span className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-amber-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeView("takes")}
            className={`relative py-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
              activeView === "takes"
                ? "text-[#F3F5F9]"
                : "text-[#8B95A7] hover:text-[#E8ECF2]"
            }`}
          >
            <span className="tabular-nums">
              {takesCount > 0 ? `Takes (${takesCount})` : "Takes"}
            </span>
            {activeView === "takes" && (
              <span className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-amber-500" />
            )}
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onRestoreDefault}
            disabled={isDefaultScript}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#131822] px-3.5 py-2 text-xs font-medium text-[#E8ECF2] transition-colors duration-150 hover:border-white/20 hover:bg-[#1A2130] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restore Story
          </button>
        </div>
      </div>
    </header>
  );
}
