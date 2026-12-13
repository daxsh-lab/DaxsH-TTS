/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { HeaderBar, StudioView } from "./components/HeaderBar";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { ScriptEditor } from "./components/ScriptEditor";
import { TakesView } from "./components/TakesView";
import { TransportBar } from "./components/TransportBar";
import { VoiceRack } from "./components/VoiceRack";
import { DEFAULT_SCRIPT, TONE_PRESETS } from "./constants/voices";
import {
  AnalyzeScenesResponse,
  AudioTake,
  EmotionEnhanceMode,
  EnhanceScriptResponse,
  PacingLevel,
  SceneBlockDetection,
  TTSApiResponse,
  UserPreset,
  VoiceName,
} from "./types/tts";
import {
  analyzeWavAudio,
  base64ToWavBlob,
  computeScriptMetrics,
  deriveTakeFileBaseName,
  extractCurlySceneBlocks,
  MAX_SCRIPT_WORDS,
  wavBlobToMp3Blob,
} from "./utils/audio";

const STORAGE_SCRIPT_KEY = "rebel_gpt_studio_script_v1";
const STORAGE_USER_PRESETS_KEY = "rebel_gpt_studio_user_presets_v1";
const SPEED_STEPS = [0.85, 1.0, 1.15, 1.25];

function composeDirectionPrompt(emotion: string, pacing: PacingLevel): string {
  return `${pacing} pacing, ${emotion.toLowerCase()} emotional delivery, natural breathing and expressive vocal nuance.`;
}

export default function App() {
  const [activeView, setActiveView] = useState<StudioView>("script");

  const [scriptText, setScriptText] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SCRIPT_KEY);
      return saved !== null ? saved : DEFAULT_SCRIPT;
    } catch {
      return DEFAULT_SCRIPT;
    }
  });

  const [selectedVoice, setSelectedVoice] = useState<VoiceName>("Charon");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    TONE_PRESETS[0].id
  );
  const [selectedEmotion, setSelectedEmotion] = useState<string>(
    TONE_PRESETS[0].emotion
  );
  const [selectedPacing, setSelectedPacing] = useState<PacingLevel>(
    TONE_PRESETS[0].pacing
  );
  const [stylePrompt, setStylePrompt] = useState<string>(
    TONE_PRESETS[0].stylePrompt
  );
  const [userPresets, setUserPresets] = useState<UserPreset[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_USER_PRESETS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item): item is UserPreset =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.label === "string" &&
          typeof item.emotion === "string" &&
          typeof item.pacing === "string" &&
          typeof item.stylePrompt === "string"
      );
    } catch {
      return [];
    }
  });

  const [enhanceMode, setEnhanceMode] =
    useState<EmotionEnhanceMode>("balanced");
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhanceError, setEnhanceError] = useState<string | null>(null);
  const [previousScriptBeforeEnhance, setPreviousScriptBeforeEnhance] =
    useState<string | null>(null);

  const [detectedScenes, setDetectedScenes] = useState<SceneBlockDetection[]>([]);
  const [isAnalyzingScenes, setIsAnalyzingScenes] = useState(false);
  const [analyzeScenesError, setAnalyzeScenesError] = useState<string | null>(
    null
  );

  const [takes, setTakes] = useState<AudioTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [useLiteModel, setUseLiteModel] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quotaFallbackAvailable, setQuotaFallbackAvailable] = useState(false);
  const [exportingMp3TakeId, setExportingMp3TakeId] = useState<string | null>(
    null
  );
  const [exportError, setExportError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [previewLoadingVoice, setPreviewLoadingVoice] =
    useState<VoiceName | null>(null);
  const [previewPlayingVoice, setPreviewPlayingVoice] =
    useState<VoiceName | null>(null);
  const [cachedPreviewVoices, setCachedPreviewVoices] = useState<Set<VoiceName>>(
    () => new Set()
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewCacheRef = useRef<Map<VoiceName, string>>(new Map());
  const takesRef = useRef<AudioTake[]>([]);
  takesRef.current = takes;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SCRIPT_KEY, scriptText);
    } catch {
      // Ignore storage quota errors
    }
  }, [scriptText]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_USER_PRESETS_KEY,
        JSON.stringify(userPresets)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [userPresets]);

  useEffect(() => {
    let active = true;
    fetch("/api/voice-previews/cached")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { cachedVoices?: VoiceName[] } | null) => {
        if (active && data?.cachedVoices) {
          setCachedPreviewVoices(new Set(data.cachedVoices));
        }
      })
      .catch(() => {
        // Ignore non-fatal cache status lookup errors
      });

    const previewCache = previewCacheRef.current;
    return () => {
      active = false;
      for (const take of takesRef.current) {
        URL.revokeObjectURL(take.audioUrl);
      }
      for (const previewUrl of previewCache.values()) {
        URL.revokeObjectURL(previewUrl);
      }
      previewCache.clear();
    };
  }, []);

  const activeTake = takes.find((t) => t.id === activeTakeId) ?? null;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!activeTake) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    if (audio.src !== activeTake.audioUrl) {
      audio.src = activeTake.audioUrl;
      audio.playbackRate = playbackRate;
      setCurrentTime(0);
      setDuration(activeTake.durationSeconds);
    }
  }, [activeTake, playbackRate]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const handleSelectPreset = (presetId: string) => {
    const found =
      TONE_PRESETS.find((p) => p.id === presetId) ??
      userPresets.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(found.id);
    setSelectedEmotion(found.emotion);
    setSelectedPacing(found.pacing);
    setStylePrompt(found.stylePrompt);
  };

  const handleSaveUserPreset = (name: string) => {
    const cleanLabel = name.trim().slice(0, 40);
    const cleanStyle = stylePrompt.trim();
    if (!cleanLabel || !cleanStyle) return;

    const existing = userPresets.find(
      (p) => p.label.toLowerCase() === cleanLabel.toLowerCase()
    );
    if (existing) {
      const updated: UserPreset = {
        ...existing,
        label: cleanLabel,
        emotion: selectedEmotion,
        pacing: selectedPacing,
        stylePrompt: cleanStyle,
      };
      setUserPresets((prev) =>
        prev.map((p) => (p.id === existing.id ? updated : p))
      );
      setSelectedPresetId(existing.id);
      return;
    }

    const created: UserPreset = {
      id: `user-${crypto.randomUUID()}`,
      label: cleanLabel,
      emotion: selectedEmotion,
      pacing: selectedPacing,
      stylePrompt: cleanStyle,
      createdAt: Date.now(),
    };
    setUserPresets((prev) => [created, ...prev]);
    setSelectedPresetId(created.id);
  };

  const handleDeleteUserPreset = (presetId: string) => {
    setUserPresets((prev) => prev.filter((p) => p.id !== presetId));
    if (selectedPresetId === presetId) {
      setSelectedPresetId("custom");
    }
  };

  const handleSelectEmotion = (emotion: string) => {
    setSelectedEmotion(emotion);
    setSelectedPresetId("custom");
    setStylePrompt(composeDirectionPrompt(emotion, selectedPacing));
  };

  const handleSelectPacing = (pacing: PacingLevel) => {
    setSelectedPacing(pacing);
    setSelectedPresetId("custom");
    setStylePrompt(composeDirectionPrompt(selectedEmotion, pacing));
  };

  const handleChangeStylePrompt = (nextStyle: string) => {
    setStylePrompt(nextStyle);
    const matching =
      TONE_PRESETS.find((p) => p.stylePrompt.trim() === nextStyle.trim()) ??
      userPresets.find((p) => p.stylePrompt.trim() === nextStyle.trim());
    if (matching) {
      setSelectedPresetId(matching.id);
      setSelectedEmotion(matching.emotion);
      setSelectedPacing(matching.pacing);
    } else {
      setSelectedPresetId("custom");
    }
  };

  const handleRestoreDefault = () => {
    setScriptText(DEFAULT_SCRIPT);
    setPreviousScriptBeforeEnhance(null);
    setDetectedScenes([]);
    setAnalyzeScenesError(null);
    setErrorMessage(null);
    setEnhanceError(null);
  };

  const handleAnalyzeScenes = async () => {
    const trimmed = scriptText.trim();
    if (!trimmed || isAnalyzingScenes) return;

    const blocks = extractCurlySceneBlocks(trimmed);
    if (blocks.length === 0) {
      setDetectedScenes([]);
      return;
    }

    setIsAnalyzingScenes(true);
    setAnalyzeScenesError(null);

    try {
      const response = await fetch("/api/analyze-scenes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || "Failed to detect scenes.");
      }

      const data = payload as AnalyzeScenesResponse;
      setDetectedScenes(Array.isArray(data.scenes) ? data.scenes : []);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to analyze bracketed scenes right now.";
      setAnalyzeScenesError(msg);
    } finally {
      setIsAnalyzingScenes(false);
    }
  };

  const handleUpdateSceneDetection = (
    index: number,
    patch: Partial<Pick<SceneBlockDetection, "voiceName" | "stylePrompt">>
  ) => {
    setDetectedScenes((prev) =>
      prev.map((scene) =>
        scene.index === index ? { ...scene, ...patch } : scene
      )
    );
  };

  const handleAutoEnhance = async () => {
    const trimmed = scriptText.trim();
    if (!trimmed || isEnhancing) return;

    setIsEnhancing(true);
    setEnhanceError(null);

    try {
      const response = await fetch("/api/enhance-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          mode: enhanceMode,
          emotion: selectedEmotion,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || "Failed to add vocal cues.");
      }

      const data = payload as EnhanceScriptResponse;
      setPreviousScriptBeforeEnhance(scriptText);
      setScriptText(data.enhancedScript);
      if (data.suggestedStyle) {
        setStylePrompt(data.suggestedStyle);
        setSelectedPresetId("custom");
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to enhance script right now.";
      setEnhanceError(msg);
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleUndoEnhance = () => {
    if (previousScriptBeforeEnhance === null) return;
    setScriptText(previousScriptBeforeEnhance);
    setPreviousScriptBeforeEnhance(null);
  };

  const handleGenerate = async (overrideLite?: boolean) => {
    const trimmed = scriptText.trim();
    if (!trimmed || isGenerating) return;

    const useLite = overrideLite !== undefined ? overrideLite : useLiteModel;

    setIsGenerating(true);
    setErrorMessage(null);
    setQuotaFallbackAvailable(false);

    try {
      const customToneStyles: Record<string, string> = {};
      for (const preset of TONE_PRESETS) {
        customToneStyles[preset.label.toLowerCase()] = preset.stylePrompt;
      }
      for (const preset of userPresets) {
        customToneStyles[preset.label.toLowerCase()] = preset.stylePrompt;
      }

      const curlyBlocks = extractCurlySceneBlocks(trimmed);
      const hasMatchingSceneOverrides =
        curlyBlocks.length > 0 &&
        detectedScenes.length === curlyBlocks.length &&
        curlyBlocks.every((blk, idx) => detectedScenes[idx]?.rawText === blk.rawText);

      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          voiceName: selectedVoice,
          stylePrompt: stylePrompt.trim(),
          customToneStyles,
          useLiteFallback: useLite,
          sceneOverrides: hasMatchingSceneOverrides ? detectedScenes : undefined,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        if (
          response.status === 429 &&
          !useLite &&
          payload?.errorCode === "DAILY_QUOTA_EXCEEDED"
        ) {
          setQuotaFallbackAvailable(true);
        }
        throw new Error(payload?.error || "Speech synthesis failed.");
      }

      const data = payload as TTSApiResponse;
      if (Array.isArray(data.detectedScenes)) {
        setDetectedScenes(data.detectedScenes);
      }

      const wavBlob = base64ToWavBlob(
        data.audioBase64,
        data.mimeType || "audio/wav"
      );
      const audioUrl = URL.createObjectURL(wavBlob);
      const { durationSeconds, peaks } = await analyzeWavAudio(wavBlob);

      const preset =
        TONE_PRESETS.find((p) => p.id === selectedPresetId) ??
        userPresets.find((p) => p.id === selectedPresetId);
      const toneLabel = preset ? preset.label : selectedEmotion;

      const createdAt = Date.now();
      const resolvedVoice = data.voiceName || selectedVoice;
      const fileBaseName = deriveTakeFileBaseName(
        trimmed,
        resolvedVoice,
        createdAt
      );

      const newTake: AudioTake = {
        id: crypto.randomUUID(),
        createdAt,
        fileBaseName,
        voiceName: resolvedVoice,
        voicesUsed: data.voicesUsed,
        detectedScenes: data.detectedScenes,
        toneLabel,
        stylePrompt: stylePrompt.trim(),
        scriptText: trimmed,
        audioUrl,
        wavBlob,
        durationSeconds,
        peaks,
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);

      requestAnimationFrame(() => {
        const audio = audioRef.current;
        if (audio) {
          audio.src = newTake.audioUrl;
          audio.playbackRate = playbackRate;
          audio
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        }
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to generate speech right now. Please try again.";
      setErrorMessage(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const stopPreviewAudio = useCallback(() => {
    const previewAudio = previewAudioRef.current;
    if (previewAudio) {
      previewAudio.pause();
      previewAudio.currentTime = 0;
    }
    setPreviewPlayingVoice(null);
  }, []);

  const handlePreviewVoice = async (voiceName: VoiceName) => {
    if (previewPlayingVoice === voiceName) {
      stopPreviewAudio();
      return;
    }
    if (previewLoadingVoice) return;

    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    stopPreviewAudio();

    setErrorMessage(null);
    setQuotaFallbackAvailable(false);

    let previewUrl = previewCacheRef.current.get(voiceName);

    if (!previewUrl) {
      setPreviewLoadingVoice(voiceName);
      try {
        const response = await fetch("/api/voice-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            voiceName,
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || "Voice preview failed.");
        }

        const data = payload as TTSApiResponse;
        const wavBlob = base64ToWavBlob(
          data.audioBase64,
          data.mimeType || "audio/wav"
        );
        previewUrl = URL.createObjectURL(wavBlob);
        previewCacheRef.current.set(voiceName, previewUrl);
        setCachedPreviewVoices((prev) => {
          const next = new Set(prev);
          next.add(voiceName);
          return next;
        });
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load voice preview right now.";
        setErrorMessage(message);
        setPreviewLoadingVoice(null);
        return;
      } finally {
        setPreviewLoadingVoice(null);
      }
    }

    const previewAudio = previewAudioRef.current;
    if (previewAudio && previewUrl) {
      previewAudio.src = previewUrl;
      previewAudio
        .play()
        .then(() => setPreviewPlayingVoice(voiceName))
        .catch(() => setPreviewPlayingVoice(null));
    }
  };

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !activeTake) return;

    if (audio.paused) {
      stopPreviewAudio();
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [activeTake, stopPreviewAudio]);

  const handlePlayTake = (take: AudioTake) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (activeTakeId === take.id) {
      handleTogglePlay();
      return;
    }

    stopPreviewAudio();
    setActiveTakeId(take.id);
    requestAnimationFrame(() => {
      if (!audioRef.current) return;
      audioRef.current.src = take.audioUrl;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    });
  };

  const handleSeek = (timeSeconds: number) => {
    const audio = audioRef.current;
    if (!audio || !activeTake) return;
    audio.currentTime = timeSeconds;
    setCurrentTime(timeSeconds);
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_STEPS.indexOf(playbackRate);
    const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    setPlaybackRate(next);
  };

  const handleDownloadTake = (take: AudioTake) => {
    const link = document.createElement("a");
    link.href = take.audioUrl;
    link.download = `${take.fileBaseName}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadMp3Take = async (take: AudioTake) => {
    if (exportingMp3TakeId) return;
    setExportingMp3TakeId(take.id);
    setExportError(null);

    try {
      const mp3Blob = await wavBlobToMp3Blob(take.wavBlob, 192);
      const mp3Url = URL.createObjectURL(mp3Blob);
      const link = document.createElement("a");
      link.href = mp3Url;
      link.download = `${take.fileBaseName}.mp3`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(mp3Url), 1000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to encode audio as MP3.";
      setExportError(msg);
    } finally {
      setExportingMp3TakeId(null);
    }
  };

  const handleLoadScript = (take: AudioTake) => {
    setScriptText(take.scriptText);
    setSelectedVoice(take.voiceName);
    setDetectedScenes(take.detectedScenes ?? []);
    handleChangeStylePrompt(take.stylePrompt);
    setActiveView("script");
  };

  const handleDeleteTake = (takeId: string) => {
    const target = takes.find((t) => t.id === takeId);
    if (target) {
      URL.revokeObjectURL(target.audioUrl);
    }

    const remaining = takes.filter((t) => t.id !== takeId);
    setTakes(remaining);

    if (activeTakeId === takeId) {
      setActiveTakeId(remaining[0]?.id ?? null);
    }
  };

  const isDefaultScript = scriptText.trim() === DEFAULT_SCRIPT.trim();
  const scriptWordCount = computeScriptMetrics(scriptText).words;
  const hasSpeakableText =
    scriptText
      .replace(/\[tone:\s*[^\]]+\]/gi, "")
      .replace(/[{}]/g, "")
      .trim().length > 0;
  const canGenerate = hasSpeakableText && scriptWordCount <= MAX_SCRIPT_WORDS;

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0E14] text-[#E8ECF2]">
      <HeaderBar
        activeView={activeView}
        onChangeView={setActiveView}
        takesCount={takes.length}
        isDefaultScript={isDefaultScript}
        onRestoreDefault={handleRestoreDefault}
      />

      <OfflineIndicator />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-8">
        {activeView === "script" ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ScriptEditor
                scriptText={scriptText}
                onChangeScript={setScriptText}
                onClearScript={() => {
                  setScriptText("");
                  setPreviousScriptBeforeEnhance(null);
                  setDetectedScenes([]);
                  setAnalyzeScenesError(null);
                }}
                userPresets={userPresets}
                currentStylePrompt={stylePrompt}
                enhanceMode={enhanceMode}
                onChangeEnhanceMode={setEnhanceMode}
                isEnhancing={isEnhancing}
                canUndoEnhance={previousScriptBeforeEnhance !== null}
                enhanceError={enhanceError}
                onDismissEnhanceError={() => setEnhanceError(null)}
                onAutoEnhance={handleAutoEnhance}
                onUndoEnhance={handleUndoEnhance}
                detectedScenes={detectedScenes}
                isAnalyzingScenes={isAnalyzingScenes}
                analyzeScenesError={analyzeScenesError}
                onDismissAnalyzeScenesError={() => setAnalyzeScenesError(null)}
                onAnalyzeScenes={handleAnalyzeScenes}
                onUpdateSceneDetection={handleUpdateSceneDetection}
              />
            </div>

            <div className="lg:col-span-4">
              <VoiceRack
                selectedVoice={selectedVoice}
                onSelectVoice={setSelectedVoice}
                previewLoadingVoice={previewLoadingVoice}
                previewPlayingVoice={previewPlayingVoice}
                cachedPreviewVoices={cachedPreviewVoices}
                onPreviewVoice={handlePreviewVoice}
                selectedPresetId={selectedPresetId}
                onSelectPreset={handleSelectPreset}
                userPresets={userPresets}
                onSaveUserPreset={handleSaveUserPreset}
                onDeleteUserPreset={handleDeleteUserPreset}
                selectedEmotion={selectedEmotion}
                onSelectEmotion={handleSelectEmotion}
                selectedPacing={selectedPacing}
                onSelectPacing={handleSelectPacing}
                stylePrompt={stylePrompt}
                onChangeStylePrompt={handleChangeStylePrompt}
                isGenerating={isGenerating}
                canGenerate={canGenerate}
                useLiteModel={useLiteModel}
                onChangeUseLiteModel={(nextLite) => {
                  setUseLiteModel(nextLite);
                  setErrorMessage(null);
                  setQuotaFallbackAvailable(false);
                }}
                errorMessage={errorMessage}
                quotaFallbackAvailable={quotaFallbackAvailable}
                onDismissError={() => {
                  setErrorMessage(null);
                  setQuotaFallbackAvailable(false);
                }}
                onGenerate={() => handleGenerate()}
                onRetryWithLite={() => {
                  setUseLiteModel(true);
                  handleGenerate(true);
                }}
              />
            </div>
          </div>
        ) : (
          <TakesView
            takes={takes}
            activeTakeId={activeTakeId}
            isPlaying={isPlaying}
            exportingMp3TakeId={exportingMp3TakeId}
            exportError={exportError}
            onDismissExportError={() => setExportError(null)}
            onPlayTake={handlePlayTake}
            onLoadScript={handleLoadScript}
            onDeleteTake={handleDeleteTake}
            onDownloadTake={handleDownloadTake}
            onDownloadMp3Take={handleDownloadMp3Take}
            onGoToScript={() => setActiveView("script")}
          />
        )}
      </main>

      <TransportBar
        activeTake={activeTake}
        isPlaying={isPlaying}
        isGenerating={isGenerating}
        currentTime={currentTime}
        duration={duration}
        playbackRate={playbackRate}
        onTogglePlay={handleTogglePlay}
        onSeek={handleSeek}
        onCycleSpeed={handleCycleSpeed}
        onDownload={handleDownloadTake}
      />

      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      <audio
        ref={previewAudioRef}
        onEnded={() => setPreviewPlayingVoice(null)}
        onPause={() => setPreviewPlayingVoice(null)}
      />
    </div>
  );
}
