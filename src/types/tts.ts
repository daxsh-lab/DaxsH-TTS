export type VoiceName =
  | "Charon"
  | "Kore"
  | "Fenrir"
  | "Puck"
  | "Zephyr"
  | "Aoede"
  | "Leda"
  | "Orus"
  | "Achernar"
  | "Algenib"
  | "Algieba"
  | "Alnilam"
  | "Autonoe"
  | "Callirrhoe"
  | "Despina"
  | "Enceladus"
  | "Erinome"
  | "Gacrux"
  | "Iapetus"
  | "Pulcherrima"
  | "Rasalgethi"
  | "Sadachbia"
  | "Sadaltager"
  | "Schedar"
  | "Sulafat"
  | "Umbriel"
  | "Vindemiatrix"
  | "Zubenelgenubi";

export type VoiceCategory = "all" | "warm" | "dramatic" | "bright";

export type PacingLevel = "Slow" | "Measured" | "Natural" | "Brisk";

export type EmotionEnhanceMode = "balanced" | "dramatic" | "playful" | "dynamic";

export interface VoiceOption {
  id: VoiceName;
  name: string;
  register: string;
  gender: "Male" | "Female";
  ageProfile: string;
  category: Exclude<VoiceCategory, "all">;
  description: string;
}

export interface TonePreset {
  id: string;
  label: string;
  emotion: string;
  pacing: PacingLevel;
  stylePrompt: string;
}

export interface UserPreset extends TonePreset {
  createdAt: number;
}

export interface VocalCue {
  tag: string;
  label: string;
  hint: string;
}

export interface SceneBlockDetection {
  index: number;
  rawText: string;
  spokenText: string;
  character: string;
  ageGroup: string;
  gender: "Female" | "Male" | "Neutral";
  scenario: string;
  emotionLabel: string;
  voiceName: VoiceName;
  stylePrompt: string;
}

export interface AudioTake {
  id: string;
  createdAt: number;
  fileBaseName: string;
  voiceName: VoiceName;
  voicesUsed?: VoiceName[];
  detectedScenes?: SceneBlockDetection[];
  toneLabel: string;
  stylePrompt: string;
  scriptText: string;
  audioUrl: string;
  wavBlob: Blob;
  durationSeconds: number;
  peaks: number[];
}

export interface TTSApiResponse {
  audioBase64: string;
  mimeType: string;
  voiceName: VoiceName;
  voicesUsed?: VoiceName[];
  detectedScenes?: SceneBlockDetection[];
}

export interface AnalyzeScenesResponse {
  scenes: SceneBlockDetection[];
}

export interface EnhanceScriptResponse {
  enhancedScript: string;
  suggestedStyle: string;
}
