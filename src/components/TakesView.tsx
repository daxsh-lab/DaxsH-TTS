import { AlertCircle, Download, FileText, Loader2, Pause, Play, Trash2, X } from "lucide-react";
import { AudioTake } from "../types/tts";
import { formatTimecode } from "../utils/audio";

interface TakesViewProps {
  takes: AudioTake[];
  activeTakeId: string | null;
  isPlaying: boolean;
  exportingMp3TakeId: string | null;
  exportError: string | null;
  onDismissExportError: () => void;
  onPlayTake: (take: AudioTake) => void;
  onLoadScript: (take: AudioTake) => void;
  onDeleteTake: (takeId: string) => void;
  onDownloadTake: (take: AudioTake) => void;
  onDownloadMp3Take: (take: AudioTake) => void;
  onGoToScript: () => void;
}

export function TakesView({
  takes,
  activeTakeId,
  isPlaying,
  exportingMp3TakeId,
  exportError,
  onDismissExportError,
  onPlayTake,
  onLoadScript,
  onDeleteTake,
  onDownloadTake,
  onDownloadMp3Take,
  onGoToScript,
}: TakesViewProps) {
  if (takes.length === 0) {
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#121722] px-8 py-16 text-center">
        <h2 className="font-display text-xl font-semibold text-[#F3F5F9]">
          No voice takes recorded yet
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#8B95A7]">
          Generate your first narration from the Script view to audition different voices, compare tone directions, and download WAV or MP3 files.
        </p>
        <button
          type="button"
          onClick={onGoToScript}
          className="mt-6 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#0B0E14] transition-colors duration-150 hover:bg-amber-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          Open Script Studio
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Synthesized audio takes"
      className="rounded-xl border border-white/[0.08] bg-[#121722]"
    >
      <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
        <div>
          <h1 className="font-display text-lg font-semibold text-[#F3F5F9]">
            Session Takes
          </h1>
          <p className="mt-0.5 text-xs text-[#8B95A7]">
            Compare generated voice renders and export WAV or MP3 audio
          </p>
        </div>
        <span className="font-mono text-xs text-[#8B95A7] tabular-nums">
          {takes.length} {takes.length === 1 ? "take" : "takes"}
        </span>
      </div>

      {exportError && (
        <div
          role="alert"
          className="mx-6 mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{exportError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissExportError}
            aria-label="Dismiss export error"
            className="rounded p-0.5 text-red-300 hover:bg-red-500/20 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="divide-y divide-white/[0.06]">
        {takes.map((take) => {
          const isCurrent = take.id === activeTakeId;
          const isCurrentPlaying = isCurrent && isPlaying;
          const isExportingMp3 = exportingMp3TakeId === take.id;
          const timeLabel = new Date(take.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });

          return (
            <div
              key={take.id}
              className={`flex flex-col gap-4 px-6 py-4 transition-colors duration-150 sm:flex-row sm:items-center sm:justify-between ${
                isCurrent ? "bg-amber-500/[0.05]" : "hover:bg-white/[0.02]"
              }`}
            >
              <div className="flex items-start gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => onPlayTake(take)}
                  aria-label={isCurrentPlaying ? "Pause take" : "Play take"}
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isCurrent
                      ? "bg-amber-500 text-[#0B0E14] hover:bg-amber-400"
                      : "border border-white/[0.12] bg-[#0B0E14] text-[#F3F5F9] hover:border-amber-500/60 hover:text-amber-300"
                  }`}
                >
                  {isCurrentPlaying ? (
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 fill-current translate-x-0.5" aria-hidden="true" />
                  )}
                </button>

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#F3F5F9]">
                    {take.fileBaseName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#8B95A7]">
                    <span className="font-medium text-[#D5DCE6]">
                      {take.voicesUsed && take.voicesUsed.length > 1
                        ? take.voicesUsed.join(", ")
                        : take.voiceName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{take.toneLabel}</span>
                    {take.detectedScenes && take.detectedScenes.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-300">
                          {take.detectedScenes.length}{" "}
                          {take.detectedScenes.length === 1 ? "auto-scene" : "auto-scenes"}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatTimecode(take.durationSeconds)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#6F798B] tabular-nums">
                      {timeLabel}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadScript(take)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B0E14] px-3 py-1.5 text-xs font-medium text-[#D5DCE6] transition-colors duration-150 hover:border-white/20 hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Load Script
                </button>

                <button
                  type="button"
                  onClick={() => onDownloadTake(take)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B0E14] px-3 py-1.5 text-xs font-medium text-[#D5DCE6] transition-colors duration-150 hover:border-amber-500/40 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  WAV
                </button>

                <button
                  type="button"
                  disabled={exportingMp3TakeId !== null}
                  onClick={() => onDownloadMp3Take(take)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B0E14] px-3 py-1.5 text-xs font-medium text-[#D5DCE6] transition-colors duration-150 hover:border-amber-500/40 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  {isExportingMp3 ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" aria-hidden="true" />
                  ) : (
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {isExportingMp3 ? "MP3..." : "MP3"}
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteTake(take.id)}
                  aria-label="Delete take"
                  className="rounded-lg border border-transparent p-2 text-[#8B95A7] transition-colors duration-150 hover:bg-red-500/10 hover:text-red-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
