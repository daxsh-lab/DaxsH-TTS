import "dotenv/config";
import express from "express";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_VOICES = new Set([
  "Charon",
  "Kore",
  "Fenrir",
  "Puck",
  "Zephyr",
  "Aoede",
  "Orus",
  "Leda",
  "Achernar",
  "Algenib",
  "Algieba",
  "Alnilam",
  "Autonoe",
  "Callirrhoe",
  "Despina",
  "Enceladus",
  "Erinome",
  "Gacrux",
  "Iapetus",
  "Pulcherrima",
  "Rasalgethi",
  "Sadachbia",
  "Sadaltager",
  "Schedar",
  "Sulafat",
  "Umbriel",
  "Vindemiatrix",
  "Zubenelgenubi",
]);
const MAX_WORDS = 3000;
const MAX_TEXT_LENGTH = 30000;
const MAX_STYLE_LENGTH = 500;
const TTS_CHUNK_CHARS = 4500;
const MAX_CACHEABLE_BASE64_BYTES = 8 * 1024 * 1024;
const PREVIEW_CACHE_DIR = path.join(os.tmpdir(), "daxsh-tts-previews");

function readDiskPreview(voiceName: string): string | null {
  try {
    const filePath = path.join(PREVIEW_CACHE_DIR, `${voiceName}.wav`);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath).toString("base64");
    }
  } catch {
    // Ignore disk cache read errors
  }
  return null;
}

function writeDiskPreview(voiceName: string, audioBase64: string): void {
  try {
    fs.mkdirSync(PREVIEW_CACHE_DIR, { recursive: true });
    const filePath = path.join(PREVIEW_CACHE_DIR, `${voiceName}.wav`);
    fs.writeFileSync(filePath, Buffer.from(audioBase64, "base64"));
  } catch {
    // Ignore disk cache write errors
  }
}

const BUILTIN_TONE_STYLES: Record<string, string> = {
  "somber storyteller":
    "Slow, contemplative narrator with deliberate pauses between thoughts, hushed emotional weight, and a reflective close-mic presence.",
  "midnight radio":
    "Intimate late-night broadcast host, warm low-end resonance, unhurried pacing, speaking softly as if to a single listener in the dark.",
  "warm documentary":
    "Measured, articulate documentary narration with calm clarity, subtle rise on pivotal lines, and grounded human warmth.",
  "cinematic monologue":
    "Dramatic, atmospheric voiceover with tense stillness in opening lines, building gravity toward the final realization.",
  "quiet reflection":
    "Gentle, vulnerable first-person reflection, soft breathy texture, natural hesitations, and understated sincerity.",
  "joyful & upbeat":
    "Bright, smiling, energetic voice filled with genuine enthusiasm, buoyant rhythm, and light natural warmth.",
  "playful & amused":
    "Mischievous, amused conversational tone with a grin in the voice, playful timing, and effortless lightheartedness.",
  "heartbroken & tender":
    "Fragile, emotionally raw delivery on the edge of a quiet ache, soft vocal breaks, and deep human tenderness.",
  "urgent & intense":
    "High-stakes, urgent delivery with tight focus, crisp articulation, and escalating emotional intensity.",
  "dry & sarcastic":
    "Deadpan, dryly amused delivery with sharp timing, understated irony, and raised-eyebrow inflection.",
  "zack d. films style":
    "Steady, natural-paced short-form explainer narrator with calm, deadpan matter-of-fact authority, crisp diction, brief clean pauses between facts, and an inquisitive hook cadence that builds quiet suspense.",
  "horror storytelling":
    "Eerie, spine-chilling horror narrator with hushed close-mic dread, steady flowing cadence, tight unsettling pauses before reveals, and low menacing gravity.",
  contemplative: "Measured pacing, contemplative emotional delivery, natural breathing and expressive vocal nuance.",
  melancholic: "Slow pacing, melancholic emotional delivery, natural breathing and expressive vocal nuance.",
  "warm & empathetic": "Measured pacing, warm & empathetic emotional delivery, natural breathing and expressive vocal nuance.",
  "suspenseful & tense": "Measured pacing, suspenseful & tense emotional delivery, natural breathing and expressive vocal nuance.",
  "dramatic & urgent": "Brisk pacing, dramatic & urgent emotional delivery, crisp articulation and urgency.",
  "sarcastic & dry": "Natural pacing, sarcastic & dry delivery with understated irony.",
  "deadpan & matter-of-fact": "Natural pacing, deadpan & matter-of-fact delivery with crisp authority.",
  "serene & calm": "Slow pacing, serene & calm emotional delivery with unhurried stillness.",
  "whispered & intimate": "Slow pacing, whispered & intimate close-mic delivery.",
  "eerie & chilling": "Measured pacing, eerie & chilling horror delivery with hushed dread and steady suspenseful flow.",
};

interface VoiceCastProfile {
  voiceName: string;
  gender: "Male" | "Female";
  ageProfile: string;
  register: string;
  description: string;
}

const VOICE_CAST_CATALOG: VoiceCastProfile[] = [
  { voiceName: "Leda", gender: "Female", ageProfile: "Child / Teen / Young (8-22)", register: "Youthful Soprano", description: "Energetic, bright, youthful delivery" },
  { voiceName: "Zephyr", gender: "Female", ageProfile: "Young Adult (20s)", register: "Bright Soprano", description: "Crisp, luminous modern voice" },
  { voiceName: "Achernar", gender: "Female", ageProfile: "Young Adult (Teens-20s)", register: "Soft Soprano", description: "Gentle, tender, intimate warmth" },
  { voiceName: "Pulcherrima", gender: "Female", ageProfile: "Young Adult (20s-30s)", register: "Forward Alto", description: "Expressive, upfront dynamic voice" },
  { voiceName: "Autonoe", gender: "Female", ageProfile: "Adult (25-35)", register: "Bright Alto", description: "Radiant, articulate, uplifting" },
  { voiceName: "Callirrhoe", gender: "Female", ageProfile: "Adult (25-40)", register: "Easy-Going Alto", description: "Friendly, conversational charm" },
  { voiceName: "Aoede", gender: "Female", ageProfile: "Adult (25-40)", register: "Breezy Alto", description: "Relaxed, warm natural storyteller" },
  { voiceName: "Erinome", gender: "Female", ageProfile: "Adult (30s)", register: "Clear Alto", description: "Crisp, precise enunciation" },
  { voiceName: "Kore", gender: "Female", ageProfile: "Adult (30s-40s)", register: "Firm Alto", description: "Clear, poised, strong emotional clarity" },
  { voiceName: "Despina", gender: "Female", ageProfile: "Adult (30s-40s)", register: "Smooth Alto", description: "Polished, silky refined voice" },
  { voiceName: "Sulafat", gender: "Female", ageProfile: "Adult (30s-45)", register: "Warm Alto", description: "Inviting, empathetic, soft resonance" },
  { voiceName: "Vindemiatrix", gender: "Female", ageProfile: "Mature / Gentle Elder (45-70)", register: "Gentle Alto", description: "Compassionate, delicate tender delivery" },
  { voiceName: "Gacrux", gender: "Female", ageProfile: "Mature / Elderly (50s-75+)", register: "Mature Alto", description: "Seasoned, thoughtful lived-in depth" },
  { voiceName: "Puck", gender: "Male", ageProfile: "Youthful / Young Adult (Teens-20s)", register: "Upbeat Tenor", description: "Expressive, nimble, energetic" },
  { voiceName: "Sadachbia", gender: "Male", ageProfile: "Youthful / Young Adult (10s-20s)", register: "Lively Tenor", description: "Spirited, animated momentum" },
  { voiceName: "Enceladus", gender: "Male", ageProfile: "Young Adult (20s)", register: "Breathy Tenor", description: "Soft, close-mic breathiness" },
  { voiceName: "Zubenelgenubi", gender: "Male", ageProfile: "Young Adult / Adult (20s-35)", register: "Casual Baritone", description: "Natural everyday conversational" },
  { voiceName: "Charon", gender: "Male", ageProfile: "Adult (30s-40s)", register: "Calm Baritone", description: "Grounded, atmospheric storyteller" },
  { voiceName: "Algieba", gender: "Male", ageProfile: "Adult (30s-40s)", register: "Smooth Baritone", description: "Velvety, calm assurance" },
  { voiceName: "Iapetus", gender: "Male", ageProfile: "Adult (30s-40s)", register: "Clear Baritone", description: "Clean, resonant structured voice" },
  { voiceName: "Rasalgethi", gender: "Male", ageProfile: "Adult (30s-40s)", register: "Measured Tenor", description: "Informative, analytical poise" },
  { voiceName: "Alnilam", gender: "Male", ageProfile: "Adult (30s-45)", register: "Confident Baritone", description: "Bold, decisive delivery" },
  { voiceName: "Schedar", gender: "Male", ageProfile: "Adult (30s-45)", register: "Even Baritone", description: "Balanced, steady natural pacing" },
  { voiceName: "Fenrir", gender: "Male", ageProfile: "Mature Adult (40s-50s)", register: "Resonant Bass", description: "Cinematic, commanding dramatic low voice" },
  { voiceName: "Orus", gender: "Male", ageProfile: "Mature Adult (40s-50s)", register: "Deep Baritone", description: "Firm, steady authoritative depth" },
  { voiceName: "Sadaltager", gender: "Male", ageProfile: "Mature / Senior (45-65)", register: "Authoritative Baritone", description: "Knowledgeable, commanding presence" },
  { voiceName: "Umbriel", gender: "Male", ageProfile: "Mature / Older (45-65)", register: "Relaxed Baritone", description: "Easy-going, unhurried quiet charm" },
  { voiceName: "Algenib", gender: "Male", ageProfile: "Older / Elderly (55-80+)", register: "Gravelly Bass", description: "Textured, weathered gritty elder character" },
];

interface ExtractedCurlyBlock {
  index: number;
  rawText: string;
  start: number;
  end: number;
}

interface SceneBlockDetection {
  index: number;
  rawText: string;
  spokenText: string;
  character: string;
  ageGroup: string;
  gender: "Female" | "Male" | "Neutral";
  scenario: string;
  emotionLabel: string;
  voiceName: string;
  stylePrompt: string;
}

function extractCurlySceneBlocks(text: string): ExtractedCurlyBlock[] {
  const regex = /\{([^{}]+)\}/g;
  const blocks: ExtractedCurlyBlock[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const inner = match[1].trim();
    if (inner.length > 0) {
      blocks.push({
        index: blocks.length,
        rawText: inner,
        start: match.index,
        end: regex.lastIndex,
      });
    }
  }
  return blocks;
}

function fallbackVoiceForProfile(gender: string, ageGroup: string): string {
  const g = gender.toLowerCase();
  const a = ageGroup.toLowerCase();
  const isChildOrTeen = /child|kid|boy|girl|teen|youth|young\b/.test(a) && !/young adult/.test(a);
  const isYoungAdult = /young adult|20s|early twenties/.test(a);
  const isElder = /elder|old|senior|grand|60|70|80|90/.test(a);

  if (g.includes("female") || g.includes("woman") || g.includes("girl")) {
    if (isChildOrTeen) return "Leda";
    if (isYoungAdult) return "Zephyr";
    if (isElder) return "Gacrux";
    return "Kore";
  }

  if (isChildOrTeen) return "Puck";
  if (isYoungAdult) return "Sadachbia";
  if (isElder) return "Algenib";
  return "Charon";
}

function countScriptWords(text: string): number {
  const clean = text
    .trim()
    .replace(/\[tone:\s*[^\]]+\]/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[{}]/g, " ");
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function resolveToneDirective(
  directive: string,
  defaultStyle: string | undefined,
  customToneStyles: Record<string, string>
): string | undefined {
  const trimmed = directive.trim();
  if (!trimmed) return defaultStyle;

  const lower = trimmed.toLowerCase();
  if (lower === "default" || lower === "reset") {
    return defaultStyle;
  }

  const pipeIdx = trimmed.indexOf("|");
  if (pipeIdx !== -1) {
    const customPart = trimmed.slice(pipeIdx + 1).trim();
    return customPart ? customPart.slice(0, MAX_STYLE_LENGTH) : defaultStyle;
  }

  if (customToneStyles[lower]) {
    return customToneStyles[lower].slice(0, MAX_STYLE_LENGTH);
  }
  if (BUILTIN_TONE_STYLES[lower]) {
    return BUILTIN_TONE_STYLES[lower].slice(0, MAX_STYLE_LENGTH);
  }

  return trimmed.slice(0, MAX_STYLE_LENGTH);
}

function parseToneSegments(
  text: string,
  defaultStyle: string | undefined,
  customToneStyles: Record<string, string>,
  initialStyle?: string | undefined
): { text: string; stylePrompt?: string; endingStyle?: string }[] {
  const regex = /\[tone:\s*([^\]]+)\]/gi;
  const rawSegments: { text: string; stylePrompt?: string }[] = [];

  let currentStyle = initialStyle !== undefined ? initialStyle : defaultStyle;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const chunkText = text.slice(lastIndex, match.index).trim();
    if (chunkText.length > 0) {
      rawSegments.push({ text: chunkText, stylePrompt: currentStyle });
    }
    currentStyle = resolveToneDirective(
      match[1],
      defaultStyle,
      customToneStyles
    );
    lastIndex = regex.lastIndex;
  }

  const tailText = text.slice(lastIndex).trim();
  if (tailText.length > 0) {
    rawSegments.push({ text: tailText, stylePrompt: currentStyle });
  }

  return rawSegments.map((seg, i) =>
    i === rawSegments.length - 1 ? { ...seg, endingStyle: currentStyle } : seg
  );
}

function parseScriptSegments(
  text: string,
  defaultVoice: string,
  defaultStyle: string | undefined,
  customToneStyles: Record<string, string>,
  sceneDetections: SceneBlockDetection[]
): { text: string; voiceName: string; stylePrompt?: string }[] {
  const blocks = extractCurlySceneBlocks(text);
  const rawSegments: { text: string; voiceName: string; stylePrompt?: string }[] = [];

  let currentNarratorStyle = defaultStyle;
  let cursor = 0;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const beforeText = text.slice(cursor, block.start);
    if (beforeText.trim().length > 0) {
      const toneSegs = parseToneSegments(
        beforeText,
        defaultStyle,
        customToneStyles,
        currentNarratorStyle
      );
      for (const seg of toneSegs) {
        rawSegments.push({
          text: seg.text,
          voiceName: defaultVoice,
          stylePrompt: seg.stylePrompt,
        });
        if (seg.endingStyle !== undefined) {
          currentNarratorStyle = seg.endingStyle;
        }
      }
      // Also update currentNarratorStyle if beforeText ended with a [tone: ...] marker and no trailing words
      const markerMatches = [...beforeText.matchAll(/\[tone:\s*([^\]]+)\]/gi)];
      if (markerMatches.length > 0) {
        const lastMarker = markerMatches[markerMatches.length - 1];
        currentNarratorStyle = resolveToneDirective(
          lastMarker[1],
          defaultStyle,
          customToneStyles
        );
      }
    }

    const detection = sceneDetections.find((d) => d.index === block.index);
    const spoken = (detection?.spokenText || block.rawText).trim();
    if (spoken.length > 0) {
      rawSegments.push({
        text: spoken,
        voiceName:
          detection && ALLOWED_VOICES.has(detection.voiceName)
            ? detection.voiceName
            : defaultVoice,
        stylePrompt: detection?.stylePrompt || currentNarratorStyle,
      });
    }

    cursor = block.end;
  }

  const tail = text.slice(cursor);
  if (tail.trim().length > 0) {
    const toneSegs = parseToneSegments(
      tail,
      defaultStyle,
      customToneStyles,
      currentNarratorStyle
    );
    for (const seg of toneSegs) {
      rawSegments.push({
        text: seg.text,
        voiceName: defaultVoice,
        stylePrompt: seg.stylePrompt,
      });
    }
  }

  const merged: { text: string; voiceName: string; stylePrompt?: string }[] = [];
  for (const seg of rawSegments) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.voiceName === seg.voiceName &&
      (prev.stylePrompt ?? "") === (seg.stylePrompt ?? "")
    ) {
      prev.text = `${prev.text}\n\n${seg.text}`;
    } else {
      merged.push({ ...seg });
    }
  }

  return merged;
}

function splitScriptIntoChunks(text: string, maxChars = TTS_CHUNK_CHARS): string[] {
  if (text.length <= maxChars) return [text];

  const segments: string[] = [];
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);

  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      segments.push(para);
      continue;
    }

    const sentences = para.split(/(?<=[.!?])\s+/).filter(Boolean);
    for (const sentence of sentences) {
      if (sentence.length <= maxChars) {
        segments.push(sentence);
        continue;
      }

      const words = sentence.split(/\s+/).filter(Boolean);
      let current = "";
      for (const word of words) {
        if (current.length + word.length + 1 > maxChars && current.length > 0) {
          segments.push(current);
          current = word;
        } else {
          current = current ? `${current} ${word}` : word;
        }
      }
      if (current) segments.push(current);
    }
  }

  const chunks: string[] = [];
  let buffer = "";
  for (const seg of segments) {
    const separator = buffer ? "\n\n" : "";
    if (buffer.length + separator.length + seg.length > maxChars && buffer.length > 0) {
      chunks.push(buffer);
      buffer = seg;
    } else {
      buffer = `${buffer}${separator}${seg}`;
    }
  }
  if (buffer) chunks.push(buffer);

  return chunks.length > 0 ? chunks : [text];
}

function extractWavDataChunk(wav: Buffer): {
  header: Buffer;
  dataSizeOffset: number;
  data: Buffer;
} | null {
  if (wav.length < 44) return null;
  if (wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") {
    return null;
  }

  let offset = 12;
  while (offset + 8 <= wav.length) {
    const chunkId = wav.toString("ascii", offset, offset + 4);
    const chunkSize = wav.readUInt32LE(offset + 4);
    const bodyOffset = offset + 8;

    if (chunkId === "data") {
      const safeSize = Math.min(chunkSize, wav.length - bodyOffset);
      return {
        header: wav.subarray(0, bodyOffset),
        dataSizeOffset: offset + 4,
        data: wav.subarray(bodyOffset, bodyOffset + safeSize),
      };
    }

    offset = bodyOffset + chunkSize + (chunkSize % 2);
  }

  return null;
}

function mergeWavBuffers(buffers: Buffer[], insertPauseBefore?: boolean[]): Buffer {
  if (buffers.length === 1) return buffers[0];

  const parsed = buffers.map((b) => extractWavDataChunk(b));
  const first = parsed[0];
  if (!first || parsed.some((p) => p === null)) {
    return Buffer.concat([
      buffers[0],
      ...buffers.slice(1).map((b) => (b.length > 44 ? b.subarray(44) : b)),
    ]);
  }

  // 140ms silence pad (24kHz * 0.14s * 2 bytes/sample = 6720 bytes) when switching speakers
  const speakerPauseBuffer = Buffer.alloc(6720);
  const pcmChunks: Buffer[] = [];
  for (let i = 0; i < parsed.length; i++) {
    if (i > 0 && insertPauseBefore?.[i]) {
      pcmChunks.push(speakerPauseBuffer);
    }
    pcmChunks.push(parsed[i]!.data);
  }

  const totalDataSize = pcmChunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const headerCopy = Buffer.from(first.header);
  const combined = Buffer.concat([headerCopy, ...pcmChunks]);

  combined.writeUInt32LE(combined.length - 8, 4);
  combined.writeUInt32LE(totalDataSize, first.dataSizeOffset);
  return combined;
}

function createGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      apiVersion: "v1beta",
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const TTS_PRIMARY_MODEL = "gemini-3.8-flash-tts";
const TTS_FALLBACK_MODEL = "gemini-3.8-flash-lite-tts";

function isDailyQuotaError(msg: string): boolean {
  return (
    msg.includes("GenerateRequestsPerDay") ||
    msg.includes("requests per day") ||
    msg.includes("PerDay")
  );
}

function extractRetryWindow(msg: string): string | null {
  const match = msg.match(/retry in\s+([0-9]+h[0-9]+m|[0-9]+m[0-9]+s|[0-9]+(?:\.[0-9]+)?s)/i);
  return match ? match[1] : null;
}

async function synthesizeWithRetry(
  ai: GoogleGenAI,
  text: string,
  voiceName: string,
  stylePrompt?: string,
  modelName: string = TTS_PRIMARY_MODEL
): Promise<{ audioBase64: string; mimeType: string; modelUsed: string }> {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const part: { text: string; speechMetadata?: { style: string } } = {
        text,
      };
      if (stylePrompt && stylePrompt.trim().length > 0) {
        part.speechMetadata = { style: stylePrompt.trim() };
      }

      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: "user",
            parts: [part],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inlineData?.data) {
        throw new Error("No audio data returned by the TTS model.");
      }

      return {
        audioBase64: inlineData.data,
        mimeType: inlineData.mimeType || "audio/wav",
        modelUsed: modelName,
      };
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);

      // Never retry daily quota exhaustion — it will not reset within seconds.
      if (isDailyQuotaError(msg)) {
        throw err;
      }

      const isTransient =
        msg.includes("429") ||
        msg.includes("503") ||
        msg.includes("500") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("RESOURCE_EXHAUSTED");

      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }

      const delayMs = 600 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

function mapApiError(err: unknown): {
  statusCode: number;
  errorCode?: string;
  clientMessage: string;
} {
  const rawMessage = err instanceof Error ? err.message : "Request failed.";
  let statusCode = 500;
  let errorCode: string | undefined;
  let clientMessage = rawMessage;

  if (rawMessage.includes("GEMINI_API_KEY is not configured")) {
    statusCode = 500;
    clientMessage =
      "Server API key is missing. Please configure GEMINI_API_KEY in Settings > Secrets.";
  } else if (rawMessage.includes("PERMISSION_DENIED") || rawMessage.includes("403")) {
    statusCode = 403;
    clientMessage =
      "API permission denied. Please verify your Gemini API key in Settings > Secrets.";
  } else if (rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("400")) {
    statusCode = 400;
    clientMessage =
      "Invalid request or API key. Check your script formatting or Settings > Secrets.";
  } else if (rawMessage.includes("RESOURCE_EXHAUSTED") || rawMessage.includes("429")) {
    statusCode = 429;
    if (isDailyQuotaError(rawMessage)) {
      errorCode = "DAILY_QUOTA_EXCEEDED";
      const retryWindow = extractRetryWindow(rawMessage);
      const resetNote = retryWindow ? ` (resets in ~${retryWindow})` : "";
      clientMessage = `Free Tier daily limit (10 requests/day) reached for gemini-3.8-flash-tts${resetNote}. Select a billing-enabled API key in Settings > Secrets to raise your quota, or try Flash-Lite TTS below.`;
    } else {
      errorCode = "RATE_LIMITED";
      clientMessage =
        "Rate limit reached. Please wait a few seconds and try again, or upgrade to a billing-enabled API key in Settings > Secrets.";
    }
  }

  return { statusCode, errorCode, clientMessage };
}

const TTS_CACHE_MAX = 24;
const ttsCache = new Map<
  string,
  {
    audioBase64: string;
    mimeType: string;
    modelUsed: string;
    voicesUsed?: string[];
    detectedScenes?: SceneBlockDetection[];
  }
>();

function getCachedTts(key: string) {
  const hit = ttsCache.get(key);
  if (!hit) return null;
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setCachedTts(
  key: string,
  value: {
    audioBase64: string;
    mimeType: string;
    modelUsed: string;
    voicesUsed?: string[];
    detectedScenes?: SceneBlockDetection[];
  }
) {
  if (ttsCache.size >= TTS_CACHE_MAX) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(key, value);
}

const SCENE_CACHE_MAX = 32;
const sceneAnalysisCache = new Map<string, SceneBlockDetection[]>();

function getCachedScenes(scriptText: string): SceneBlockDetection[] | null {
  const hit = sceneAnalysisCache.get(scriptText);
  if (!hit) return null;
  sceneAnalysisCache.delete(scriptText);
  sceneAnalysisCache.set(scriptText, hit);
  return hit;
}

function setCachedScenes(scriptText: string, scenes: SceneBlockDetection[]) {
  if (sceneAnalysisCache.size >= SCENE_CACHE_MAX) {
    const oldestKey = sceneAnalysisCache.keys().next().value;
    if (oldestKey !== undefined) {
      sceneAnalysisCache.delete(oldestKey);
    }
  }
  sceneAnalysisCache.set(scriptText, scenes);
}

async function analyzeCurlyScenes(
  ai: GoogleGenAI,
  fullText: string
): Promise<SceneBlockDetection[]> {
  const blocks = extractCurlySceneBlocks(fullText);
  if (blocks.length === 0) return [];

  const cached = getCachedScenes(fullText);
  if (cached && cached.length === blocks.length) {
    return cached;
  }

  // Build script with explicit block indices so the model anchors every detection accurately
  let annotatedScript = "";
  let cursor = 0;
  for (const b of blocks) {
    annotatedScript += fullText.slice(cursor, b.start);
    annotatedScript += `[SCENE_BLOCK_${b.index}]{${b.rawText}}`;
    cursor = b.end;
  }
  annotatedScript += fullText.slice(cursor);

  const catalogText = VOICE_CAST_CATALOG.map(
    (v) =>
      `- ${v.voiceName}: ${v.gender} | Age: ${v.ageProfile} | ${v.register} | ${v.description}`
  ).join("\n");

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Analyze every bracketed [SCENE_BLOCK_N]{...} line in this script using the full surrounding story context.

For each [SCENE_BLOCK_N]{...} block in order (0 to ${blocks.length - 1}):
1. Detect who the speaking character is (from context or an explicit speaker tag inside the braces).
2. Infer the character's realistic ageGroup (e.g. "Child (7-10)", "Teenager (14-17)", "Young Adult (20s)", "Middle-Aged (40s)", "Elderly (70s)") and gender ("Female", "Male", or "Neutral").
3. Detect the exact dramatic scenario and emotional context from both the surrounding story and the line itself.
4. Select the single best matching voiceName from the Studio Voice Catalog below that matches the character's gender, age, and role. Keep the SAME voiceName whenever the same character speaks again in another block.
5. Write a vivid, specific stylePrompt (under 280 chars) for TTS speechMetadata.style that captures the character's age, gender vocal quality, emotion, pacing, and scenario acoustics (e.g. "Elderly 75-year-old man with a weathered, gravelly yet tender voice, slow unhurried pacing in a quiet emotional farewell").
6. Provide emotionLabel (2-4 words, e.g. "Anxious Whisper", "Playful Wonder", "Weary Tenderness").
7. Provide spokenText: the words to be spoken aloud. If the text inside {...} starts with a speaker label followed by a colon (like "Grandpa:" or "Maya (20s):"), strip ONLY that speaker prefix; otherwise keep the exact original text and any inline <breath>/<sigh>/etc. vocal tags intact.

Studio Voice Catalog (you MUST pick voiceName strictly from this list):
${catalogText}

Script:
${annotatedScript}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            index: { type: Type.INTEGER },
            character: { type: Type.STRING },
            ageGroup: { type: Type.STRING },
            gender: { type: Type.STRING },
            scenario: { type: Type.STRING },
            emotionLabel: { type: Type.STRING },
            voiceName: { type: Type.STRING },
            stylePrompt: { type: Type.STRING },
            spokenText: { type: Type.STRING },
          },
          required: [
            "index",
            "character",
            "ageGroup",
            "gender",
            "scenario",
            "emotionLabel",
            "voiceName",
            "stylePrompt",
            "spokenText",
          ],
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? "[]").trim()) as Array<
    Partial<SceneBlockDetection>
  >;

  const result: SceneBlockDetection[] = blocks.map((block) => {
    const match = parsed.find((item) => item?.index === block.index) ?? parsed[block.index];
    const rawGender = (match?.gender ?? "Neutral").trim();
    const normalizedGender: "Female" | "Male" | "Neutral" = /female/i.test(rawGender)
      ? "Female"
      : /male/i.test(rawGender)
        ? "Male"
        : "Neutral";
    const ageGroup = (match?.ageGroup ?? "Adult").trim() || "Adult";
    const candidateVoice = (match?.voiceName ?? "").trim();
    const voiceName = ALLOWED_VOICES.has(candidateVoice)
      ? candidateVoice
      : fallbackVoiceForProfile(normalizedGender, ageGroup);

    const stylePrompt =
      (match?.stylePrompt ?? "").trim().slice(0, MAX_STYLE_LENGTH) ||
      `${ageGroup} ${normalizedGender.toLowerCase()} character speaking naturally in context.`;

    const spokenText = (match?.spokenText ?? block.rawText).trim() || block.rawText;

    return {
      index: block.index,
      rawText: block.rawText,
      spokenText,
      character: (match?.character ?? "Character").trim() || "Character",
      ageGroup,
      gender: normalizedGender,
      scenario: (match?.scenario ?? "Contextual dialogue").trim() || "Contextual dialogue",
      emotionLabel: (match?.emotionLabel ?? "Expressive").trim() || "Expressive",
      voiceName,
      stylePrompt,
    };
  });

  setCachedScenes(fullText, result);
  return result;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/analyze-scenes", async (req, res) => {
    try {
      const { text } = req.body ?? {};
      if (typeof text !== "string" || text.trim().length === 0) {
        res.status(400).json({ error: "Script text cannot be empty." });
        return;
      }

      const trimmedText = text.trim();
      if (trimmedText.length > MAX_TEXT_LENGTH) {
        res.status(400).json({
          error: `Script exceeds ${MAX_TEXT_LENGTH} characters.`,
        });
        return;
      }

      const blocks = extractCurlySceneBlocks(trimmedText);
      if (blocks.length === 0) {
        res.json({ scenes: [] });
        return;
      }

      const ai = createGenAIClient();
      const scenes = await analyzeCurlyScenes(ai, trimmedText);
      res.json({ scenes });
    } catch (err: unknown) {
      console.error("Analyze scenes error:", err instanceof Error ? err.message : err);
      const { statusCode, errorCode, clientMessage } = mapApiError(err);
      res.status(statusCode).json({ error: clientMessage, errorCode });
    }
  });

  app.post("/api/tts", async (req, res) => {
    try {
      const {
        text,
        voiceName,
        stylePrompt,
        customToneStyles,
        useLiteFallback,
        sceneOverrides,
      } = req.body ?? {};

      if (typeof text !== "string" || text.trim().length === 0) {
        res.status(400).json({ error: "Script text cannot be empty." });
        return;
      }

      const trimmedText = text.trim();
      const wordCount = countScriptWords(trimmedText);
      if (wordCount > MAX_WORDS) {
        res.status(400).json({
          error: `Script is too long (${wordCount} words). Please keep it under ${MAX_WORDS} words per render.`,
        });
        return;
      }

      if (trimmedText.length > MAX_TEXT_LENGTH) {
        res.status(400).json({
          error: `Script is too long (${trimmedText.length} characters). Please keep it under ${MAX_TEXT_LENGTH} characters per render.`,
        });
        return;
      }

      const selectedVoice =
        typeof voiceName === "string" && ALLOWED_VOICES.has(voiceName)
          ? voiceName
          : "Charon";

      const cleanStyle =
        typeof stylePrompt === "string" && stylePrompt.trim().length > 0
          ? stylePrompt.trim().slice(0, MAX_STYLE_LENGTH)
          : undefined;

      const normalizedCustomStyles: Record<string, string> = {};
      if (customToneStyles && typeof customToneStyles === "object") {
        for (const [k, v] of Object.entries(
          customToneStyles as Record<string, unknown>
        )) {
          if (typeof v === "string" && v.trim().length > 0) {
            normalizedCustomStyles[k.trim().toLowerCase()] = v
              .trim()
              .slice(0, MAX_STYLE_LENGTH);
          }
        }
      }

      const ai = createGenAIClient();
      const curlyBlocks = extractCurlySceneBlocks(trimmedText);
      let detectedScenes: SceneBlockDetection[] = [];

      if (curlyBlocks.length > 0) {
        const overridesValid =
          Array.isArray(sceneOverrides) &&
          sceneOverrides.length === curlyBlocks.length &&
          curlyBlocks.every((blk, idx) => {
            const ov = sceneOverrides[idx] as Partial<SceneBlockDetection> | undefined;
            return (
              Boolean(ov) &&
              ov?.rawText === blk.rawText &&
              typeof ov?.voiceName === "string" &&
              ALLOWED_VOICES.has(ov.voiceName) &&
              typeof ov?.stylePrompt === "string" &&
              ov.stylePrompt.trim().length > 0
            );
          });

        if (overridesValid) {
          detectedScenes = (sceneOverrides as SceneBlockDetection[]).map((ov, idx) => ({
            ...ov,
            index: idx,
            spokenText: (ov.spokenText || curlyBlocks[idx].rawText).trim(),
            stylePrompt: ov.stylePrompt.trim().slice(0, MAX_STYLE_LENGTH),
          }));
        } else {
          detectedScenes = await analyzeCurlyScenes(ai, trimmedText);
        }
      }

      const scriptSegments = parseScriptSegments(
        trimmedText,
        selectedVoice,
        cleanStyle,
        normalizedCustomStyles,
        detectedScenes
      );
      if (scriptSegments.length === 0) {
        res.status(400).json({
          error: "Script has no spoken text outside of tone markers.",
        });
        return;
      }

      const modelToUse =
        useLiteFallback === true ? TTS_FALLBACK_MODEL : TTS_PRIMARY_MODEL;

      const cacheKey = `${modelToUse}::${JSON.stringify(scriptSegments)}`;
      const cached = getCachedTts(cacheKey);
      if (cached) {
        res.json({
          audioBase64: cached.audioBase64,
          mimeType: cached.mimeType,
          voiceName: selectedVoice,
          voicesUsed: cached.voicesUsed,
          detectedScenes: cached.detectedScenes,
          modelUsed: cached.modelUsed,
        });
        return;
      }

      const chunkTasks: { text: string; voiceName: string; stylePrompt?: string }[] = [];
      for (const seg of scriptSegments) {
        const subChunks = splitScriptIntoChunks(seg.text);
        for (const sub of subChunks) {
          chunkTasks.push({
            text: sub,
            voiceName: seg.voiceName,
            stylePrompt: seg.stylePrompt,
          });
        }
      }

      const voicesUsed = Array.from(new Set(chunkTasks.map((t) => t.voiceName)));
      let result: {
        audioBase64: string;
        mimeType: string;
        modelUsed: string;
        voicesUsed: string[];
        detectedScenes: SceneBlockDetection[];
      };

      if (chunkTasks.length === 1) {
        const single = await synthesizeWithRetry(
          ai,
          chunkTasks[0].text,
          chunkTasks[0].voiceName,
          chunkTasks[0].stylePrompt,
          modelToUse
        );
        result = {
          ...single,
          voicesUsed,
          detectedScenes,
        };
      } else {
        const wavBuffers: Buffer[] = [];
        const insertPauseBefore: boolean[] = [];
        let mimeType = "audio/wav";
        for (let i = 0; i < chunkTasks.length; i++) {
          const task = chunkTasks[i];
          const partResult = await synthesizeWithRetry(
            ai,
            task.text,
            task.voiceName,
            task.stylePrompt,
            modelToUse
          );
          mimeType = partResult.mimeType || mimeType;
          wavBuffers.push(Buffer.from(partResult.audioBase64, "base64"));
          insertPauseBefore.push(
            i > 0 && chunkTasks[i - 1].voiceName !== task.voiceName
          );
        }
        const merged = mergeWavBuffers(wavBuffers, insertPauseBefore);
        result = {
          audioBase64: merged.toString("base64"),
          mimeType,
          modelUsed: modelToUse,
          voicesUsed,
          detectedScenes,
        };
      }

      if (result.audioBase64.length <= MAX_CACHEABLE_BASE64_BYTES) {
        setCachedTts(cacheKey, result);
      }

      res.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        voiceName: selectedVoice,
        voicesUsed: result.voicesUsed,
        detectedScenes: result.detectedScenes,
        modelUsed: result.modelUsed,
      });
    } catch (err: unknown) {
      const { statusCode, errorCode, clientMessage } = mapApiError(err);
      if (statusCode === 429) {
        console.warn("TTS quota limit reached:", clientMessage);
      } else {
        console.error(
          "TTS synthesis error:",
          err instanceof Error ? err.message : err
        );
      }
      res.status(statusCode).json({ error: clientMessage, errorCode });
    }
  });

  app.get("/api/voice-previews/cached", (_req, res) => {
    try {
      if (!fs.existsSync(PREVIEW_CACHE_DIR)) {
        res.json({ cachedVoices: [] });
        return;
      }
      const files = fs.readdirSync(PREVIEW_CACHE_DIR);
      const cachedVoices = files
        .filter((f) => f.endsWith(".wav"))
        .map((f) => f.slice(0, -4))
        .filter((name) => ALLOWED_VOICES.has(name));
      res.json({ cachedVoices });
    } catch {
      res.json({ cachedVoices: [] });
    }
  });

  app.post("/api/voice-preview", async (req, res) => {
    try {
      const { voiceName } = req.body ?? {};

      const selectedVoice =
        typeof voiceName === "string" && ALLOWED_VOICES.has(voiceName)
          ? voiceName
          : "Charon";

      // Use a single consistent studio sample per voice on Flash-Lite TTS
      // and persist to disk so previews never consume Flash 3.8 TTS quota
      // or spend repeated credits when changing tones/scripts.
      const modelToUse = TTS_FALLBACK_MODEL;
      const cacheKey = `preview::${selectedVoice}`;

      const memCached = getCachedTts(cacheKey);
      if (memCached) {
        res.json({
          audioBase64: memCached.audioBase64,
          mimeType: memCached.mimeType,
          voiceName: selectedVoice,
          modelUsed: memCached.modelUsed,
          cached: true,
        });
        return;
      }

      const diskCached = readDiskPreview(selectedVoice);
      if (diskCached) {
        const entry = {
          audioBase64: diskCached,
          mimeType: "audio/wav",
          modelUsed: modelToUse,
        };
        setCachedTts(cacheKey, entry);
        res.json({
          audioBase64: diskCached,
          mimeType: "audio/wav",
          voiceName: selectedVoice,
          modelUsed: modelToUse,
          cached: true,
        });
        return;
      }

      const sampleText = `Hello, I'm ${selectedVoice}. Here is a quick preview of how my voice sounds for your narration.`;
      const previewStyle = "Clear, natural studio voice sample with crisp presence.";

      const ai = createGenAIClient();
      const result = await synthesizeWithRetry(
        ai,
        sampleText,
        selectedVoice,
        previewStyle,
        modelToUse
      );

      if (result.audioBase64.length <= MAX_CACHEABLE_BASE64_BYTES) {
        setCachedTts(cacheKey, result);
        writeDiskPreview(selectedVoice, result.audioBase64);
      }

      res.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        voiceName: selectedVoice,
        modelUsed: result.modelUsed,
        cached: false,
      });
    } catch (err: unknown) {
      const { statusCode, errorCode, clientMessage } = mapApiError(err);
      if (statusCode === 429) {
        console.warn("Voice preview quota limit reached:", clientMessage);
      } else {
        console.error(
          "Voice preview error:",
          err instanceof Error ? err.message : err
        );
      }
      res.status(statusCode).json({ error: clientMessage, errorCode });
    }
  });

  app.post("/api/enhance-script", async (req, res) => {
    try {
      const { text, mode, emotion } = req.body ?? {};

      if (typeof text !== "string" || text.trim().length === 0) {
        res.status(400).json({ error: "Script text cannot be empty." });
        return;
      }

      const trimmedText = text.trim();
      const wordCount = countScriptWords(trimmedText);
      if (wordCount > MAX_WORDS) {
        res.status(400).json({
          error: `Script exceeds the ${MAX_WORDS}-word limit (${wordCount} words).`,
        });
        return;
      }

      if (trimmedText.length > MAX_TEXT_LENGTH) {
        res.status(400).json({
          error: `Script exceeds ${MAX_TEXT_LENGTH} characters.`,
        });
        return;
      }

      const enhanceMode =
        mode === "playful" ||
        mode === "dramatic" ||
        mode === "balanced" ||
        mode === "dynamic"
          ? mode
          : "balanced";
      const targetEmotion =
        typeof emotion === "string" && emotion.trim().length > 0
          ? emotion.trim()
          : "Natural and expressive";

      const modeInstructions: Record<string, string> = {
        balanced:
          "Insert natural vocal cues that match the emotional beats of the text (using <breath>, <sigh>, <short pause>, <exhales>, and <chuckle>, <laugh>, or <giggle> wherever lightness, relief, irony, or warmth fits). Preserve any existing [tone: ...] lines.",
        dramatic:
          "Emphasize dramatic tension, vulnerability, and cinematic pacing using <breath>, <sigh>, <gasp>, <exhales>, and <short pause> at pivotal moments. Preserve any existing [tone: ...] lines.",
        playful:
          "Add lively, expressive warmth and amusement using <laugh>, <chuckle>, <giggle>, <breath>, and <short pause> so the delivery feels animated and joyful. Preserve any existing [tone: ...] lines.",
        dynamic:
          "Identify natural emotional turning points in the script and insert mid-script tone change lines on their own lines using [tone: <Tone Label>] (choosing from: Somber Storyteller, Midnight Radio, Warm Documentary, Cinematic Monologue, Quiet Reflection, Joyful & Upbeat, Playful & Amused, Heartbroken & Tender, Urgent & Intense, Dry & Sarcastic, Horror Storytelling, Whispered & Intimate, Suspenseful & Tense, Default) alongside tasteful <breath>, <sigh>, <gasp>, <chuckle>, and <short pause> vocal cues.",
      };

      const ai = createGenAIClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Enhance the following narration script with inline vocal expression tags for Gemini 3.8 Flash TTS.

Target emotion: ${targetEmotion}
Enhancement mode: ${modeInstructions[enhanceMode]}

Strict rules:
1. Keep ALL original words, sentences, curly-bracketed {...} scene/character blocks, and paragraph breaks intact. Do not rewrite, summarize, remove words, or strip { } brackets.
2. Only use these exact supported inline vocal tags: <breath>, <sigh>, <laugh>, <chuckle>, <giggle>, <gasp>, <exhales>, <short pause>${enhanceMode === "dynamic" ? ", plus standalone [tone: <Tone Label>] lines at emotional shifts outside {...} blocks (2 to 5 shifts max across the script)" : " (and preserve any existing [tone: ...] lines untouched)"}.
3. Strip any duplicate or awkwardly stacked tags if tags already exist, placing cues tastefully (roughly 5 to 12 cues for short scripts, or ~1 cue per 120–180 words for longer scripts, so it sounds human and never cluttered).
4. Also provide a concise suggestedStyle string (under 240 chars) describing the vocal persona, emotion, and pacing for speechMetadata.style.

Script:
${trimmedText}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              enhancedScript: {
                type: Type.STRING,
                description: "The original script enriched with inline TTS vocal tags.",
              },
              suggestedStyle: {
                type: Type.STRING,
                description: "Concise vocal delivery and emotion direction for speechMetadata.style.",
              },
            },
            required: ["enhancedScript", "suggestedStyle"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim()) as {
        enhancedScript?: string;
        suggestedStyle?: string;
      };

      if (!parsed.enhancedScript || parsed.enhancedScript.trim().length === 0) {
        throw new Error("Could not generate vocal cues for this script.");
      }

      res.json({
        enhancedScript: parsed.enhancedScript.trim(),
        suggestedStyle: (parsed.suggestedStyle ?? "").trim().slice(0, MAX_STYLE_LENGTH),
      });
    } catch (err: unknown) {
      console.error("Enhance script error:", err instanceof Error ? err.message : err);
      const { statusCode, clientMessage } = mapApiError(err);
      res.status(statusCode).json({ error: clientMessage });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
      plugins: [
        {
          name: "disable-hmr-ws-client",
          transform(code, id) {
            if (id.replace(/\\/g, "/").endsWith("/vite/dist/client/client.mjs")) {
              return code.replace(
                "transport.connect(createHMRHandler(handleMessage));",
                ""
              );
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Application build not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`DaxsH TTS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
