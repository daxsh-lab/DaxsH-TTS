import { useMemo, useState } from "react";
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Loader2,
  Play,
  Search,
  Square,
  Volume2,
  X,
} from "lucide-react";
import {
  EMOTION_OPTIONS,
  PACING_OPTIONS,
  TONE_PRESETS,
  VOICE_OPTIONS,
} from "../constants/voices";
import { PacingLevel, UserPreset, VoiceCategory, VoiceName } from "../types/tts";

interface VoiceRackProps {
  selectedVoice: VoiceName;
  onSelectVoice: (voice: VoiceName) => void;
  previewLoadingVoice: VoiceName | null;
  previewPlayingVoice: VoiceName | null;
  cachedPreviewVoices: Set<VoiceName>;
  onPreviewVoice: (voice: VoiceName) => void;
  selectedPresetId: string;
  onSelectPreset: (presetId: string) => void;
  userPresets: UserPreset[];
  onSaveUserPreset: (name: string) => void;
  onDeleteUserPreset: (presetId: string) => void;
  selectedEmotion: string;
  onSelectEmotion: (emotion: string) => void;
  selectedPacing: PacingLevel;
  onSelectPacing: (pacing: PacingLevel) => void;
  stylePrompt: string;
  onChangeStylePrompt: (style: string) => void;
  isGenerating: boolean;
  canGenerate: boolean;
  useLiteModel: boolean;
  onChangeUseLiteModel: (useLite: boolean) => void;
  errorMessage: string | null;
  quotaFallbackAvailable: boolean;
  onDismissError: () => void;
  onGenerate: () => void;
  onRetryWithLite: () => void;
}

const CATEGORY_TABS: { id: VoiceCategory; label: string }[] = [
  { id: "all", label: "All (28)" },
  { id: "warm", label: "Warm" },
  { id: "dramatic", label: "Dramatic" },
  { id: "bright", label: "Bright" },
];

export function VoiceRack({
  selectedVoice,
  onSelectVoice,
  previewLoadingVoice,
  previewPlayingVoice,
  cachedPreviewVoices,
  onPreviewVoice,
  selectedPresetId,
  onSelectPreset,
  userPresets,
  onSaveUserPreset,
  onDeleteUserPreset,
  selectedEmotion,
  onSelectEmotion,
  selectedPacing,
  onSelectPacing,
  stylePrompt,
  onChangeStylePrompt,
  isGenerating,
  canGenerate,
  useLiteModel,
  onChangeUseLiteModel,
  errorMessage,
  quotaFallbackAvailable,
  onDismissError,
  onGenerate,
  onRetryWithLite,
}: VoiceRackProps) {
  const [category, setCategory] = useState<VoiceCategory>("all");
  const [voiceQuery, setVoiceQuery] = useState("");
  const [isNamingPreset, setIsNamingPreset] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState("");

  const handleOpenSavePreset = () => {
    setPresetNameInput("");
    setIsNamingPreset(true);
  };

  const handleConfirmSavePreset = () => {
    const clean = presetNameInput.trim();
    if (!clean || stylePrompt.trim().length === 0) return;
    onSaveUserPreset(clean);
    setPresetNameInput("");
    setIsNamingPreset(false);
  };

  const filteredVoices = useMemo(() => {
    const q = voiceQuery.trim().toLowerCase();
    return VOICE_OPTIONS.filter((v) => {
      if (category !== "all" && v.category !== category) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.register.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
      );
    });
  }, [category, voiceQuery]);

  return (
    <aside
      aria-label="Voice persona and tone controls"
      className="flex flex-col rounded-xl border border-white/[0.08] bg-[#121722]"
    >
      {/* Panel Header */}
      <div className="border-b border-white/[0.08] px-6 py-4">
        <h2 className="font-display text-lg font-semibold tracking-tight text-[#F3F5F9]">
          Voice Persona & Emotion
        </h2>
        <p className="mt-0.5 text-xs text-[#8B95A7]">
          28 studio voices · Commercial use permitted under Gemini API terms
        </p>
      </div>

      <div className="flex flex-1 flex-col gap-5 p-6">
        {/* Base Voice Selection */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold tracking-wide text-[#B4BECE]">
                Studio Voice
              </label>
              <span className="font-mono text-xs text-amber-300">
                {selectedVoice}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onPreviewVoice(selectedVoice)}
              disabled={
                previewLoadingVoice !== null &&
                previewLoadingVoice !== selectedVoice
              }
              title={
                cachedPreviewVoices.has(selectedVoice)
                  ? "Play cached voice preview (0 credits)"
                  : "Generate a 1-time sample using Flash-Lite (cached afterward; preserves Flash 3.8 quota)"
              }
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-45 ${
                previewPlayingVoice === selectedVoice
                  ? "border-amber-500/70 bg-amber-500/15 text-amber-300"
                  : "border-white/[0.08] bg-[#0B0E14] text-[#D5DCE6] hover:border-amber-500/50 hover:text-amber-300"
              }`}
            >
              {previewLoadingVoice === selectedVoice ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Loading...
                </>
              ) : previewPlayingVoice === selectedVoice ? (
                <>
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  Stop Preview
                </>
              ) : cachedPreviewVoices.has(selectedVoice) ? (
                <>
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  Preview (Cached)
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  Preview Voice
                </>
              )}
            </button>
          </div>

          {/* Category Filter + Search */}
          <div className="mb-2.5 flex flex-col gap-2">
            <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/[0.06] bg-[#0B0E14] p-1">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    category === tab.id
                      ? "bg-[#1A2130] text-[#F3F5F9]"
                      : "text-[#8B95A7] hover:text-[#E8ECF2]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6F798B]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={voiceQuery}
                onChange={(e) => setVoiceQuery(e.target.value)}
                placeholder="Filter voices by name or tone..."
                aria-label="Filter voices"
                className="w-full rounded-lg border border-white/[0.07] bg-[#0B0E14] py-1.5 pl-8 pr-3 text-xs text-[#E8ECF2] placeholder-[#5A6475] focus:border-amber-500/60 focus:outline-none focus:ring-1 focus:ring-amber-500/40"
              />
            </div>
          </div>

          {/* Scrollable Voice List */}
          <div className="max-h-[216px] space-y-1.5 overflow-y-auto pr-1">
            {filteredVoices.length === 0 ? (
              <p className="rounded-lg border border-white/[0.06] bg-[#0B0E14] px-3.5 py-4 text-center text-xs text-[#8B95A7]">
                No voices match "{voiceQuery}".
              </p>
            ) : (
              filteredVoices.map((voice) => {
                const isSelected = voice.id === selectedVoice;
                const isPreviewLoading = previewLoadingVoice === voice.id;
                const isPreviewPlaying = previewPlayingVoice === voice.id;
                return (
                  <div
                    key={voice.id}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border transition-colors duration-150 ${
                      isSelected
                        ? "border-amber-500/70 bg-amber-500/[0.08]"
                        : "border-white/[0.07] bg-[#0B0E14] hover:border-white/20 hover:bg-[#161C29]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectVoice(voice.id)}
                      className="min-w-0 flex-1 px-3.5 py-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-l-lg"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            isSelected ? "text-amber-300" : "text-[#F3F5F9]"
                          }`}
                        >
                          {voice.name}
                        </span>
                        <span className="text-xs text-[#8B95A7]">
                          · {voice.register}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#8B95A7]">
                        {voice.description}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewVoice(voice.id)}
                      disabled={
                        previewLoadingVoice !== null && !isPreviewLoading
                      }
                      aria-label={
                        isPreviewPlaying
                          ? `Stop preview for ${voice.name}`
                          : `Preview ${voice.name}`
                      }
                      title={
                        isPreviewPlaying
                          ? `Stop ${voice.name} preview`
                          : cachedPreviewVoices.has(voice.id)
                            ? `Play cached ${voice.name} preview (0 credits)`
                            : `Preview ${voice.name} via Flash-Lite (cached afterward)`
                      }
                      className={`mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-45 ${
                        isPreviewPlaying
                          ? "border-amber-500/60 bg-amber-500/20 text-amber-300"
                          : "border-white/[0.08] bg-[#121722] text-[#B4BECE] hover:border-amber-500/50 hover:text-amber-300"
                      }`}
                    >
                      {isPreviewLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : isPreviewPlaying ? (
                        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Emotion & Pacing Controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div>
            <label
              htmlFor="emotion-select"
              className="mb-1.5 block text-xs font-semibold tracking-wide text-[#B4BECE]"
            >
              Emotion
            </label>
            <select
              id="emotion-select"
              value={selectedEmotion}
              onChange={(e) => onSelectEmotion(e.target.value)}
              className="w-full rounded-lg border border-white/[0.08] bg-[#0B0E14] px-3 py-2 text-xs font-medium text-[#E8ECF2] focus:border-amber-500/60 focus:outline-none focus:ring-1 focus:ring-amber-500/40 cursor-pointer"
            >
              {EMOTION_OPTIONS.map((emotion) => (
                <option key={emotion} value={emotion}>
                  {emotion}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold tracking-wide text-[#B4BECE]">
              Pacing
            </span>
            <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/[0.07] bg-[#0B0E14] p-1">
              {PACING_OPTIONS.map((pace) => (
                <button
                  key={pace}
                  type="button"
                  onClick={() => onSelectPacing(pace)}
                  className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    selectedPacing === pace
                      ? "bg-[#1A2130] text-amber-300"
                      : "text-[#8B95A7] hover:text-[#E8ECF2]"
                  }`}
                >
                  {pace}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tone Presets */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-xs font-semibold tracking-wide text-[#B4BECE]">
              Tone Presets
            </label>
            {selectedPresetId === "custom" && (
              <span className="text-xs text-amber-400">Custom direction</span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TONE_PRESETS.map((preset) => {
              const active = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    active
                      ? "border-amber-500/70 bg-amber-500/15 text-amber-300"
                      : "border-white/[0.08] bg-[#0B0E14] text-[#B4BECE] hover:border-white/20 hover:text-[#F3F5F9]"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* User Presets */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#B4BECE]">
              User Presets
            </span>
            <span className="font-mono text-xs text-[#8B95A7] tabular-nums">
              {userPresets.length} saved
            </span>
          </div>

          {userPresets.length === 0 ? (
            <p className="text-xs leading-relaxed text-[#6F798B]">
              No saved presets yet. Save a custom delivery direction below to reuse it here.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {userPresets.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`inline-flex items-center rounded-md border transition-colors duration-150 ${
                      active
                        ? "border-amber-500/70 bg-amber-500/15 text-amber-300"
                        : "border-white/[0.08] bg-[#0B0E14] text-[#B4BECE] hover:border-white/20"
                    }`}
                  >
                    <button
                      type="button"
                      title={`${preset.emotion} · ${preset.pacing} — ${preset.stylePrompt}`}
                      onClick={() => onSelectPreset(preset.id)}
                      className="max-w-[180px] truncate py-1.5 pl-2.5 pr-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-l-md"
                    >
                      {preset.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteUserPreset(preset.id)}
                      aria-label={`Delete preset ${preset.label}`}
                      title={`Delete ${preset.label}`}
                      className={`mr-1 rounded p-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? "text-amber-300/70 hover:bg-amber-500/20 hover:text-amber-200"
                          : "text-[#6F798B] hover:bg-white/[0.08] hover:text-[#F3F5F9]"
                      }`}
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Custom Style Direction Prompt */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="voice-style-prompt"
              className="text-xs font-semibold tracking-wide text-[#B4BECE]"
            >
              Custom Delivery Direction
            </label>
            <div className="flex items-center gap-2.5">
              {!isNamingPreset && (
                <button
                  type="button"
                  disabled={stylePrompt.trim().length === 0}
                  onClick={handleOpenSavePreset}
                  className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#0B0E14] px-2 py-1 text-xs font-medium text-amber-300 transition-colors duration-150 hover:border-amber-500/50 hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Save Preset
                </button>
              )}
              <span className="font-mono text-xs text-[#6F798B] tabular-nums">
                {stylePrompt.length}/500
              </span>
            </div>
          </div>
          <textarea
            id="voice-style-prompt"
            value={stylePrompt}
            maxLength={500}
            onChange={(e) => onChangeStylePrompt(e.target.value)}
            rows={3}
            placeholder="Describe voice texture, emotion, pacing, and mic presence..."
            className="w-full resize-none rounded-lg border border-white/[0.08] bg-[#0B0E14] px-3.5 py-2.5 text-sm leading-relaxed text-[#E8ECF2] placeholder-[#5A6475] focus:border-amber-500/60 focus:outline-none focus:ring-1 focus:ring-amber-500/40"
          />
          {isNamingPreset && (
            <div className="mt-2 flex items-center gap-2">
              <input
                type="text"
                autoFocus
                maxLength={40}
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleConfirmSavePreset();
                  } else if (e.key === "Escape") {
                    setIsNamingPreset(false);
                    setPresetNameInput("");
                  }
                }}
                placeholder="Preset name (e.g. Dark Thriller)"
                aria-label="New preset name"
                className="min-w-0 flex-1 rounded-md border border-amber-500/40 bg-[#0B0E14] px-3 py-1.5 text-xs text-[#E8ECF2] placeholder-[#5A6475] focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40"
              />
              <button
                type="button"
                disabled={presetNameInput.trim().length === 0 || stylePrompt.trim().length === 0}
                onClick={handleConfirmSavePreset}
                className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0B0E14] transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsNamingPreset(false);
                  setPresetNameInput("");
                }}
                className="rounded-md border border-white/[0.08] bg-[#0B0E14] px-2.5 py-1.5 text-xs font-medium text-[#8B95A7] transition-colors hover:text-[#E8ECF2] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="flex flex-col gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-xs text-red-200"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Dismiss error"
                className="shrink-0 rounded p-0.5 text-red-300 hover:bg-red-500/20 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {quotaFallbackAvailable && (
              <div className="pl-6">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={onRetryWithLite}
                  className="rounded-md border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors duration-150 hover:bg-amber-500/25 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Use Flash-Lite TTS Instead
                </button>
              </div>
            )}
          </div>
        )}

        {/* Model Selector */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold tracking-wide text-[#B4BECE]">
            TTS Engine
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.07] bg-[#0B0E14] p-1">
            <button
              type="button"
              onClick={() => onChangeUseLiteModel(false)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                !useLiteModel
                  ? "bg-[#1A2130] text-amber-300"
                  : "text-[#8B95A7] hover:text-[#E8ECF2]"
              }`}
            >
              Flash 3.8 TTS
            </button>
            <button
              type="button"
              onClick={() => onChangeUseLiteModel(true)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                useLiteModel
                  ? "bg-[#1A2130] text-amber-300"
                  : "text-[#8B95A7] hover:text-[#E8ECF2]"
              }`}
            >
              Flash-Lite TTS
            </button>
          </div>
        </div>

        {/* Primary Action */}
        <div className="mt-auto pt-1">
          <button
            type="button"
            disabled={!canGenerate || isGenerating}
            onClick={onGenerate}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-[#0B0E14] transition-colors duration-150 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121722]"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Synthesizing Audio...
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                Generate Speech
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
