import { useEffect, useRef } from "react";
import { Download, Loader2, Pause, Play } from "lucide-react";
import { AudioTake } from "../types/tts";
import { formatTimecode } from "../utils/audio";

interface TransportBarProps {
  activeTake: AudioTake | null;
  isPlaying: boolean;
  isGenerating: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  onTogglePlay: () => void;
  onSeek: (timeSeconds: number) => void;
  onCycleSpeed: () => void;
  onDownload: (take: AudioTake) => void;
}

export function TransportBar({
  activeTake,
  isPlaying,
  isGenerating,
  currentTime,
  duration,
  playbackRate,
  onTogglePlay,
  onSeek,
  onCycleSpeed,
  onDownload,
}: TransportBarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectiveDuration = duration > 0 ? duration : activeTake?.durationSeconds ?? 0;
  const progress = effectiveDuration > 0 ? Math.min(1, currentTime / effectiveDuration) : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const peaks =
      activeTake?.peaks && activeTake.peaks.length > 0
        ? activeTake.peaks
        : Array.from({ length: 84 }, () => 0.14);

    const barCount = peaks.length;
    const gap = 2;
    const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);
    const centerY = height / 2;

    for (let i = 0; i < barCount; i++) {
      const ratio = i / barCount;
      const barHeight = Math.max(3, peaks[i] * (height - 8));
      const x = i * (barWidth + gap);
      const y = centerY - barHeight / 2;

      if (!activeTake) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
      } else if (ratio <= progress) {
        ctx.fillStyle = "#F59E0B";
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 1.5);
      ctx.fill();
    }
  }, [activeTake, progress]);

  const handleWaveformClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activeTake || effectiveDuration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(clickRatio * effectiveDuration);
  };

  return (
    <footer
      aria-label="Audio playback transport"
      className="sticky bottom-0 z-30 border-t border-white/[0.08] bg-[#0E131C]/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-3">
        {/* Left: Play/Pause + Active Take Info */}
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            disabled={!activeTake || isGenerating}
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause narration" : "Play narration"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[#0B0E14] transition-colors duration-150 hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-[#1E2534] disabled:text-[#6F798B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            {isGenerating ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : isPlaying ? (
              <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-5 w-5 fill-current translate-x-0.5" aria-hidden="true" />
            )}
          </button>

          <div className="min-w-0">
            {isGenerating ? (
              <p className="truncate text-sm font-medium text-[#E8ECF2]">
                Synthesizing narration...
              </p>
            ) : activeTake ? (
              <>
                <p className="truncate text-sm font-medium text-[#F3F5F9]">
                  {activeTake.fileBaseName}.wav
                </p>
                <p className="truncate text-xs text-[#8B95A7]">
                  {activeTake.voicesUsed && activeTake.voicesUsed.length > 1
                    ? activeTake.voicesUsed.join(", ")
                    : activeTake.voiceName}{" "}
                  · {activeTake.toneLabel} · 24kHz WAV
                </p>
              </>
            ) : (
              <>
                <p className="truncate text-sm font-medium text-[#B4BECE]">
                  No audio synthesized yet
                </p>
                <p className="truncate text-xs text-[#6F798B]">
                  Choose a voice and click Generate Speech
                </p>
              </>
            )}
          </div>
        </div>

        {/* Center: Scrubbable Waveform + Timecode */}
        <div className="hidden md:flex flex-1 items-center gap-4 max-w-2xl">
          <span className="w-12 text-right font-mono text-xs text-[#B4BECE] tabular-nums">
            {formatTimecode(currentTime)}
          </span>
          <canvas
            ref={canvasRef}
            onClick={handleWaveformClick}
            aria-label="Audio waveform scrubber"
            className={`h-9 w-full ${
              activeTake ? "cursor-pointer" : "cursor-default"
            }`}
          />
          <span className="w-12 font-mono text-xs text-[#8B95A7] tabular-nums">
            {formatTimecode(effectiveDuration)}
          </span>
        </div>

        {/* Right: Speed + WAV Download */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!activeTake}
            onClick={onCycleSpeed}
            title="Cycle playback speed"
            className="rounded-lg border border-white/[0.08] bg-[#141A26] px-3 py-2 font-mono text-xs font-medium text-[#D5DCE6] tabular-nums transition-colors duration-150 hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {playbackRate.toFixed(2).replace(/\.00$/, ".0")}x
          </button>

          <button
            type="button"
            disabled={!activeTake}
            onClick={() => activeTake && onDownload(activeTake)}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#161D2B] px-3.5 py-2 text-xs font-medium text-[#F3F5F9] transition-colors duration-150 hover:border-amber-500/40 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download WAV
          </button>
        </div>
      </div>
    </footer>
  );
}
