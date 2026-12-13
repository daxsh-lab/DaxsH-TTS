import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Braces,
  ChevronDown,
  ChevronUp,
  Eraser,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import {
  EMOTION_OPTIONS,
  TONE_PRESETS,
  VOCAL_CUES,
  VOICE_OPTIONS,
} from "../constants/voices";
import {
  EmotionEnhanceMode,
  SceneBlockDetection,
  UserPreset,
  VoiceName,
} from "../types/tts";
import {
  computeScriptMetrics,
  extractCurlySceneBlocks,
  formatTimecode,
  MAX_SCRIPT_WORDS,
} from "../utils/audio";

interface ScriptEditorProps {
  scriptText: string;
  onChangeScript: (next: string) => void;
  onClearScript: () => void;
  userPresets: UserPreset[];
  currentStylePrompt: string;
  enhanceMode: EmotionEnhanceMode;
  onChangeEnhanceMode: (mode: EmotionEnhanceMode) => void;
  isEnhancing: boolean;
  canUndoEnhance: boolean;
  enhanceError: string | null;
  onDismissEnhanceError: () => void;
  onAutoEnhance: () => void;
  onUndoEnhance: () => void;
  detectedScenes: SceneBlockDetection[];
  isAnalyzingScenes: boolean;
  analyzeScenesError: string | null;
  onDismissAnalyzeScenesError: () => void;
  onAnalyzeScenes: () => void;
  onUpdateSceneDetection: (
    index: number,
    patch: Partial<Pick<SceneBlockDetection, "voiceName" | "stylePrompt">>
  ) => void;
}

type ReadViewBlock =
  | { type: "tone"; label: string }
  | { type: "scene"; index: number; rawText: string; detection?: SceneBlockDetection }
  | { type: "paragraph"; text: string };

export function ScriptEditor({
  scriptText,
  onChangeScript,
  onClearScript,
  userPresets,
  currentStylePrompt,
  enhanceMode,
  onChangeEnhanceMode,
  isEnhancing,
  canUndoEnhance,
  enhanceError,
  onDismissEnhanceError,
  onAutoEnhance,
  onUndoEnhance,
  detectedScenes,
  isAnalyzingScenes,
  analyzeScenesError,
  onDismissAnalyzeScenesError,
  onAnalyzeScenes,
  onUpdateSceneDetection,
}: ScriptEditorProps) {
  const [mode, setMode] = useState<"edit" | "read">("edit");
  const [selectedToneMarker, setSelectedToneMarker] = useState<string>(
    TONE_PRESETS[7]?.label ?? "Urgent & Intense"
  );
  const [isCastOpen, setIsCastOpen] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const metrics = computeScriptMetrics(scriptText);
  const isOverWordLimit = metrics.words > MAX_SCRIPT_WORDS;

  const curlyBlocks = useMemo(() => extractCurlySceneBlocks(scriptText), [scriptText]);

  const matchedScenes = useMemo(() => {
    if (
      detectedScenes.length === 0 ||
      detectedScenes.length !== curlyBlocks.length
    ) {
      return [];
    }
    const allMatch = curlyBlocks.every(
      (b, idx) => detectedScenes[idx]?.rawText === b.rawText
    );
    return allMatch ? detectedScenes : [];
  }, [curlyBlocks, detectedScenes]);

  const handleInsertCue = (tag: string) => {
    if (mode !== "edit") {
      setMode("edit");
    }
    const el = textareaRef.current;
    if (!el) {
      const separator =
        scriptText.endsWith(" ") ||
        scriptText.endsWith("\n") ||
        scriptText.length === 0
          ? ""
          : " ";
      onChangeScript(`${scriptText}${separator}${tag} `);
      return;
    }

    const start = el.selectionStart ?? scriptText.length;
    const end = el.selectionEnd ?? scriptText.length;
    const before = scriptText.slice(0, start);
    const after = scriptText.slice(end);
    const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
    const needsTrailingSpace = after.length > 0 && !/^\s/.test(after);
    const inserted = `${needsLeadingSpace ? " " : ""}${tag}${
      needsTrailingSpace ? " " : ""
    }`;
    const updated = `${before}${inserted}${after}`;

    onChangeScript(updated);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const nextPos = start + inserted.length;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const handleInsertCurlyScene = () => {
    if (mode !== "edit") {
      setMode("edit");
    }
    const el = textareaRef.current;
    if (!el) {
      const prefix =
        scriptText.trim().length === 0
          ? ""
          : scriptText.endsWith("\n")
            ? ""
            : "\n";
      onChangeScript(`${scriptText}${prefix}{}`);
      return;
    }

    const start = el.selectionStart ?? scriptText.length;
    const end = el.selectionEnd ?? scriptText.length;
    const before = scriptText.slice(0, start);
    const selected = scriptText.slice(start, end);
    const after = scriptText.slice(end);

    if (selected.length > 0) {
      const cleanSelected = selected.replace(/^\{+|\}+$/g, "");
      const wrapped = `{${cleanSelected}}`;
      const updated = `${before}${wrapped}${after}`;
      onChangeScript(updated);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(
            start + 1,
            start + 1 + cleanSelected.length
          );
        }
      });
      return;
    }

    const leadingBreak =
      before.length === 0 || before.endsWith("\n") ? "" : "\n";
    const trailingBreak = after.length === 0 || after.startsWith("\n") ? "" : "\n";
    const inserted = `${leadingBreak}{}${trailingBreak}`;
    const updated = `${before}${inserted}${after}`;
    onChangeScript(updated);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const insidePos = start + leadingBreak.length + 1;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(insidePos, insidePos);
      }
    });
  };

  const handleInsertToneShift = () => {
    if (mode !== "edit") {
      setMode("edit");
    }

    let tag = "[tone: Default]";
    if (selectedToneMarker === "__current__") {
      const clean = currentStylePrompt.trim().replace(/[\r\n\]]+/g, " ").slice(0, 240);
      tag = clean ? `[tone: Custom | ${clean}]` : "[tone: Default]";
    } else if (selectedToneMarker !== "__default__") {
      tag = `[tone: ${selectedToneMarker}]`;
    }

    const el = textareaRef.current;
    if (!el) {
      const prefix = scriptText.trim().length === 0 ? "" : scriptText.endsWith("\n") ? "\n" : "\n\n";
      onChangeScript(`${scriptText}${prefix}${tag}\n`);
      return;
    }

    const start = el.selectionStart ?? scriptText.length;
    const end = el.selectionEnd ?? scriptText.length;
    const before = scriptText.slice(0, start);
    const after = scriptText.slice(end);
    const leadingBreak =
      before.length === 0 ? "" : before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const trailingBreak = after.startsWith("\n") ? "" : "\n";
    const inserted = `${leadingBreak}${tag}${trailingBreak}`;
    const updated = `${before}${inserted}${after}`;

    onChangeScript(updated);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const nextPos = start + inserted.length;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const readViewBlocks = useMemo<ReadViewBlock[]>(() => {
    const blocks: ReadViewBlock[] = [];
    let cursor = 0;

    const pushPlainChunk = (chunk: string) => {
      const lines = chunk
        .split(/\n{2,}|\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      for (const line of lines) {
        const toneMatch = line.match(/^\[tone:\s*([^\]]+)\]$/i);
        if (toneMatch) {
          const rawTone = toneMatch[1].trim();
          const displayLabel = rawTone.includes("|")
            ? rawTone.split("|")[0].trim()
            : rawTone;
          blocks.push({ type: "tone", label: displayLabel });
        } else {
          blocks.push({ type: "paragraph", text: line });
        }
      }
    };

    for (const curly of curlyBlocks) {
      const before = scriptText.slice(cursor, curly.start);
      if (before.trim().length > 0) {
        pushPlainChunk(before);
      }
      blocks.push({
        type: "scene",
        index: curly.index,
        rawText: curly.rawText,
        detection: matchedScenes[curly.index],
      });
      cursor = curly.end;
    }

    const tail = scriptText.slice(cursor);
    if (tail.trim().length > 0) {
      pushPlainChunk(tail);
    }

    return blocks;
  }, [curlyBlocks, matchedScenes, scriptText]);

  return (
    <section
      aria-label="Narration script editor"
      className="flex flex-col rounded-xl border border-white/[0.08] bg-[#121722]"
    >
      {/* Top Script Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="font-display text-lg font-semibold tracking-tight text-[#F3F5F9]">
            Narration Script
          </h1>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#8B95A7] tabular-nums">
            <span>{metrics.lines} lines</span>
            <span aria-hidden="true">·</span>
            <span className={isOverWordLimit ? "font-semibold text-red-400" : undefined}>
              {metrics.words}/{MAX_SCRIPT_WORDS} words
            </span>
            <span aria-hidden="true">·</span>
            <span>~{formatTimecode(metrics.estimatedReadSeconds)} read</span>
            <span aria-hidden="true">·</span>
            <span>{metrics.chars} chars</span>
            {metrics.toneShifts > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">
                  {metrics.toneShifts}{" "}
                  {metrics.toneShifts === 1 ? "tone shift" : "tone shifts"}
                </span>
              </>
            )}
            {metrics.sceneBlocks > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300">
                  {metrics.sceneBlocks}{" "}
                  {metrics.sceneBlocks === 1 ? "auto-scene {}" : "auto-scenes {}"}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            role="tablist"
            aria-label="Script view mode"
            className="flex items-center gap-1 rounded-lg bg-[#0B0E14] p-1 border border-white/[0.06]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "edit"}
              onClick={() => setMode("edit")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                mode === "edit"
                  ? "bg-[#1A2130] text-[#F3F5F9]"
                  : "text-[#8B95A7] hover:text-[#E8ECF2]"
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "read"}
              onClick={() => setMode("read")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                mode === "read"
                  ? "bg-[#1A2130] text-[#F3F5F9]"
                  : "text-[#8B95A7] hover:text-[#E8ECF2]"
              }`}
            >
              Read View
            </button>
          </div>

          <button
            type="button"
            onClick={onClearScript}
            disabled={scriptText.trim().length === 0 || isEnhancing}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#8B95A7] transition-colors duration-150 hover:bg-white/[0.05] hover:text-[#E8ECF2] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>

      {/* Auto-Cue & Vocal Expression Toolbar */}
      <div className="flex flex-col gap-3 border-b border-white/[0.06] bg-[#0F131C] px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="enhance-mode-select"
              className="text-xs font-medium text-[#8B95A7]"
            >
              Expression style
            </label>
            <select
              id="enhance-mode-select"
              value={enhanceMode}
              onChange={(e) =>
                onChangeEnhanceMode(e.target.value as EmotionEnhanceMode)
              }
              disabled={isEnhancing}
              className="rounded-md border border-white/[0.08] bg-[#161C29] px-2.5 py-1.5 text-xs font-medium text-[#E8ECF2] focus:border-amber-500/60 focus:outline-none focus:ring-1 focus:ring-amber-500/40 cursor-pointer"
            >
              <option value="balanced">Balanced Emotions & Cues</option>
              <option value="dramatic">Dramatic Breaths & Sighs</option>
              <option value="playful">Playful Laughs & Giggles</option>
              <option value="dynamic">Dynamic Mid-Tone Shifts</option>
            </select>

            <button
              type="button"
              disabled={scriptText.trim().length === 0 || isEnhancing || isOverWordLimit}
              onClick={onAutoEnhance}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition-colors duration-150 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {isEnhancing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Adding Cues...
                </>
              ) : (
                <>
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Auto-Add Emotions & Cues
                </>
              )}
            </button>

            {canUndoEnhance && (
              <button
                type="button"
                disabled={isEnhancing}
                onClick={onUndoEnhance}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#161C29] px-2.5 py-1.5 text-xs font-medium text-[#D5DCE6] transition-colors duration-150 hover:border-white/20 hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                Undo Cues
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleInsertCurlyScene}
              disabled={isEnhancing}
              title="Wrap selected line in { } or insert an auto-detected character & scenario line"
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition-colors duration-150 hover:border-emerald-400/60 hover:bg-emerald-500/20 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Braces className="h-3.5 w-3.5" aria-hidden="true" />
              {"{ } Auto-Scene Line"}
            </button>

            {metrics.sceneBlocks > 0 && (
              <button
                type="button"
                disabled={isAnalyzingScenes || isEnhancing}
                onClick={onAnalyzeScenes}
                title="Preview character age, gender, scenario, auto-cast voice & tone for all { } lines"
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition-colors duration-150 hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {isAnalyzingScenes ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Detecting Cast...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {"Detect { } Scenes"}
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Manual Vocal Tag Chips & Mid-Tone Shift */}
        {mode === "edit" && (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-[#8B95A7] mr-1">
                Insert cue:
              </span>
              {VOCAL_CUES.map((cue) => (
                <button
                  key={cue.tag}
                  type="button"
                  title={cue.hint}
                  disabled={isEnhancing}
                  onClick={() => handleInsertCue(cue.tag)}
                  className="rounded-md border border-white/[0.08] bg-[#161C29] px-2.5 py-1 font-mono text-xs text-[#D5DCE6] transition-colors duration-150 hover:border-amber-500/40 hover:text-amber-300 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  {cue.tag}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.05]">
              <label
                htmlFor="mid-tone-shift-select"
                className="text-xs font-medium text-[#8B95A7]"
              >
                Mid-tone shift:
              </label>
              <select
                id="mid-tone-shift-select"
                value={selectedToneMarker}
                onChange={(e) => setSelectedToneMarker(e.target.value)}
                disabled={isEnhancing}
                className="rounded-md border border-white/[0.08] bg-[#161C29] px-2.5 py-1.5 text-xs font-medium text-[#E8ECF2] focus:border-amber-500/60 focus:outline-none focus:ring-1 focus:ring-amber-500/40 cursor-pointer"
              >
                <optgroup label="Tone Presets">
                  {TONE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.label}>
                      {preset.label}
                    </option>
                  ))}
                </optgroup>
                {userPresets.length > 0 && (
                  <optgroup label="User Presets">
                    {userPresets.map((preset) => (
                      <option key={preset.id} value={preset.label}>
                        {preset.label}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Emotions">
                  {EMOTION_OPTIONS.map((emotion) => (
                    <option key={emotion} value={emotion}>
                      {emotion}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Custom / Reset">
                  <option value="__current__">Current VoiceRack Direction</option>
                  <option value="__default__">Default (Reset to Main Tone)</option>
                </optgroup>
              </select>

              <button
                type="button"
                disabled={isEnhancing}
                onClick={handleInsertToneShift}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#161C29] px-3 py-1.5 text-xs font-medium text-amber-300 transition-colors duration-150 hover:border-amber-500/50 hover:bg-amber-500/10 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Insert Tone Shift
              </button>
            </div>
          </div>
        )}

        {isOverWordLimit && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
            <span>
              Script exceeds the {MAX_SCRIPT_WORDS}-word limit ({metrics.words} words). Trim{" "}
              {metrics.words - MAX_SCRIPT_WORDS} words to generate speech.
            </span>
          </div>
        )}

        {enhanceError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
              <span>{enhanceError}</span>
            </div>
            <button
              type="button"
              onClick={onDismissEnhanceError}
              aria-label="Dismiss script enhancement error"
              className="rounded p-0.5 text-red-300 hover:bg-red-500/20 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {analyzeScenesError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
              <span>{analyzeScenesError}</span>
            </div>
            <button
              type="button"
              onClick={onDismissAnalyzeScenesError}
              aria-label="Dismiss scene detection error"
              className="rounded p-0.5 text-red-300 hover:bg-red-500/20 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Script Surface */}
      <div className="flex-1 p-6">
        {mode === "edit" ? (
          <textarea
            ref={textareaRef}
            aria-label="Narration script text"
            value={scriptText}
            onChange={(e) => onChangeScript(e.target.value)}
            placeholder="Paste or write your script here... Wrap any dialogue or scene line in {curly brackets} to auto-detect character, age, gender, scenario, voice, and tone."
            rows={20}
            className="w-full min-h-[480px] resize-y rounded-lg border border-white/[0.06] bg-[#0B0E14] px-5 py-4 text-[16px] leading-[1.8] text-[#E8ECF2] placeholder-[#5A6475] focus:border-amber-500/60 focus:outline-none focus:ring-1 focus:ring-amber-500/40"
          />
        ) : (
          <div className="min-h-[480px] rounded-lg border border-white/[0.06] bg-[#0B0E14] px-7 py-6">
            {readViewBlocks.length === 0 ? (
              <p className="text-sm text-[#8B95A7]">
                Your script is empty. Switch to Edit or restore the original story to begin.
              </p>
            ) : (
              <div className="mx-auto max-w-[65ch] space-y-5">
                {readViewBlocks.map((block, index) => {
                  if (block.type === "tone") {
                    return (
                      <div
                        key={`tone-${index}-${block.label}`}
                        className="flex items-center gap-3 pt-2"
                      >
                        <div className="h-px flex-1 bg-white/[0.08]" />
                        <span className="font-mono text-xs font-medium text-amber-300">
                          Tone Shift · {block.label}
                        </span>
                        <div className="h-px flex-1 bg-white/[0.08]" />
                      </div>
                    );
                  }
                  if (block.type === "scene") {
                    const det = block.detection;
                    return (
                      <div
                        key={`scene-${block.index}-${index}`}
                        className="rounded-lg border border-emerald-500/25 border-l-2 border-l-emerald-400 bg-emerald-500/[0.04] px-4 py-3"
                      >
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-emerald-300">
                            {det
                              ? `${det.character} · ${det.ageGroup} · ${det.gender} → ${det.voiceName}`
                              : `Auto-Scene #${block.index + 1}`}
                          </span>
                          <span className="text-[#8B95A7]">
                            {det
                              ? `${det.emotionLabel} — ${det.scenario}`
                              : "Auto-detects character, age, gender, voice & scenario"}
                          </span>
                        </div>
                        <p className="text-[17px] leading-[1.75] text-[#F3F5F9]">
                          {det ? det.spokenText : block.rawText}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <p
                      key={`para-${index}-${block.text.slice(0, 12)}`}
                      className="text-[17px] leading-[1.75] text-[#E8ECF2]"
                    >
                      {block.text}
                    </p>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Auto-Scene Cast & Scenario Breakdown */}
        {curlyBlocks.length > 0 && (
          <div className="mt-4 rounded-lg border border-emerald-500/20 bg-[#0B0E14]">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <Braces className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span className="text-xs font-semibold text-[#F3F5F9]">
                  {"{ } Auto-Detected Characters & Scenarios"}
                </span>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  ({curlyBlocks.length})
                </span>
              </div>

              {matchedScenes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsCastOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[#8B95A7] hover:bg-white/[0.05] hover:text-[#E8ECF2] cursor-pointer"
                >
                  {isCastOpen ? (
                    <>
                      Hide
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      Show
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              )}
            </div>

            {matchedScenes.length === 0 ? (
              <div className="border-t border-white/[0.06] px-4 py-3 text-xs text-[#8B95A7]">
                Lines inside <span className="font-mono text-emerald-300">{"{...}"}</span> will automatically detect the scenario, character age, gender, voice, and tone when you click{" "}
                <strong className="text-[#E8ECF2]">Generate Speech</strong>
                {" "}or{" "}
                <strong className="text-emerald-300">{"Detect { } Scenes"}</strong>.
              </div>
            ) : (
              isCastOpen && (
                <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
                  {matchedScenes.map((scene) => (
                    <div
                      key={`${scene.index}-${scene.rawText.slice(0, 16)}`}
                      className="flex flex-col gap-2.5 px-4 py-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-emerald-300">
                            #{scene.index + 1} · {scene.character}
                          </span>
                          <span className="text-[#8B95A7]">·</span>
                          <span className="text-[#D5DCE6]">{scene.ageGroup}</span>
                          <span className="text-[#8B95A7]">·</span>
                          <span className="text-[#D5DCE6]">{scene.gender}</span>
                          <span className="text-[#8B95A7]">·</span>
                          <span className="text-amber-300 font-medium">
                            {scene.emotionLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`scene-voice-${scene.index}`}
                            className="text-[11px] font-medium text-[#8B95A7]"
                          >
                            Cast Voice
                          </label>
                          <select
                            id={`scene-voice-${scene.index}`}
                            value={scene.voiceName}
                            onChange={(e) =>
                              onUpdateSceneDetection(scene.index, {
                                voiceName: e.target.value as VoiceName,
                              })
                            }
                            className="rounded-md border border-white/[0.1] bg-[#121722] px-2 py-1 text-xs font-medium text-emerald-300 focus:border-emerald-500/60 focus:outline-none cursor-pointer"
                          >
                            {VOICE_OPTIONS.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name} ({v.gender}, {v.register})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <p className="text-xs text-[#9AA5B8]">
                        <span className="font-medium text-[#B4BECE]">Scenario:</span>{" "}
                        {scene.scenario}
                      </p>

                      <p className="truncate font-mono text-xs text-[#7D8799]">
                        “{scene.spokenText}”
                      </p>

                      <input
                        type="text"
                        aria-label={`Delivery tone for scene ${scene.index + 1}`}
                        value={scene.stylePrompt}
                        maxLength={500}
                        onChange={(e) =>
                          onUpdateSceneDetection(scene.index, {
                            stylePrompt: e.target.value,
                          })
                        }
                        className="w-full rounded-md border border-white/[0.07] bg-[#121722] px-2.5 py-1.5 text-xs text-[#D5DCE6] focus:border-emerald-500/50 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
}
