import { Mp3Encoder } from "@breezystack/lamejs";

export function base64ToWavBlob(base64: string, mimeType = "audio/wav"): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function parsePcm16Wav(arrayBuffer: ArrayBuffer): {
  channels: number;
  sampleRate: number;
  left: Int16Array;
  right?: Int16Array;
} | null {
  if (arrayBuffer.byteLength < 44) return null;
  const view = new DataView(arrayBuffer);

  // Check "RIFF" and "WAVE"
  if (view.getUint32(0, false) !== 0x52494646 || view.getUint32(8, false) !== 0x57415645) {
    return null;
  }

  let offset = 12;
  let audioFormat = 1;
  let channels = 1;
  let sampleRate = 24000;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= arrayBuffer.byteLength) {
    const chunkId = view.getUint32(offset, false);
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyOffset = offset + 8;

    if (chunkId === 0x666d7420 && bodyOffset + 16 <= arrayBuffer.byteLength) {
      // "fmt "
      audioFormat = view.getUint16(bodyOffset, true);
      channels = view.getUint16(bodyOffset + 2, true);
      sampleRate = view.getUint32(bodyOffset + 4, true);
      bitsPerSample = view.getUint16(bodyOffset + 14, true);
    } else if (chunkId === 0x64617461) {
      // "data"
      dataOffset = bodyOffset;
      dataSize = Math.min(chunkSize, arrayBuffer.byteLength - bodyOffset);
      break;
    }

    offset = bodyOffset + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || audioFormat !== 1 || bitsPerSample !== 16 || channels < 1 || channels > 2) {
    return null;
  }

  const totalSamples = Math.floor(dataSize / (2 * channels));
  if (channels === 1) {
    const left = new Int16Array(totalSamples);
    for (let i = 0; i < totalSamples; i++) {
      left[i] = view.getInt16(dataOffset + i * 2, true);
    }
    return { channels: 1, sampleRate, left };
  }

  const left = new Int16Array(totalSamples);
  const right = new Int16Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    left[i] = view.getInt16(dataOffset + i * 4, true);
    right[i] = view.getInt16(dataOffset + i * 4 + 2, true);
  }
  return { channels: 2, sampleRate, left, right };
}

function float32ToInt16(channelData: Float32Array): Int16Array {
  const result = new Int16Array(channelData.length);
  for (let i = 0; i < channelData.length; i++) {
    const s = Math.max(-1, Math.min(1, channelData[i]));
    result[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return result;
}

export async function wavBlobToMp3Blob(wavBlob: Blob, kbps = 192): Promise<Blob> {
  const arrayBuffer = await wavBlob.arrayBuffer();
  let pcm = parsePcm16Wav(arrayBuffer);

  if (!pcm) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const channels = Math.min(2, audioBuffer.numberOfChannels);
      const left = float32ToInt16(audioBuffer.getChannelData(0));
      const right = channels === 2 ? float32ToInt16(audioBuffer.getChannelData(1)) : undefined;
      pcm = {
        channels,
        sampleRate: audioBuffer.sampleRate,
        left,
        right,
      };
    } finally {
      await ctx.close();
    }
  }

  const encoder = new Mp3Encoder(pcm.channels, pcm.sampleRate, kbps);
  const mp3Parts: BlobPart[] = [];
  const blockSize = 1152;

  for (let i = 0; i < pcm.left.length; i += blockSize) {
    const leftChunk = pcm.left.subarray(i, i + blockSize);
    const rightChunk = pcm.right ? pcm.right.subarray(i, i + blockSize) : undefined;
    const encoded = encoder.encodeBuffer(leftChunk, rightChunk);
    if (encoded.length > 0) {
      mp3Parts.push(new Uint8Array(encoded));
    }
  }

  const flushed = encoder.flush();
  if (flushed.length > 0) {
    mp3Parts.push(new Uint8Array(flushed));
  }

  return new Blob(mp3Parts, { type: "audio/mpeg" });
}

export async function analyzeWavAudio(
  blob: Blob,
  barCount = 96
): Promise<{ durationSeconds: number; peaks: number[] }> {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      const channelData = audioBuffer.getChannelData(0);
      const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
      const peaks: number[] = [];

      for (let i = 0; i < barCount; i++) {
        const start = i * blockSize;
        const end = Math.min(start + blockSize, channelData.length);
        let max = 0;
        for (let j = start; j < end; j++) {
          const val = Math.abs(channelData[j]);
          if (val > max) max = val;
        }
        peaks.push(max);
      }

      const maxPeak = Math.max(...peaks, 0.01);
      const normalized = peaks.map((p) => Math.max(0.08, p / maxPeak));

      return {
        durationSeconds: audioBuffer.duration,
        peaks: normalized,
      };
    } finally {
      await ctx.close();
    }
  } catch {
    const fallbackPeaks = Array.from({ length: barCount }, (_, idx) => {
      return 0.25 + 0.5 * Math.abs(Math.sin(idx * 0.35));
    });
    return {
      durationSeconds: 0,
      peaks: fallbackPeaks,
    };
  }
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const MAX_SCRIPT_WORDS = 3000;

export interface ExtractedCurlyBlock {
  index: number;
  rawText: string;
  start: number;
  end: number;
}

export function extractCurlySceneBlocks(text: string): ExtractedCurlyBlock[] {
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

export function computeScriptMetrics(text: string): {
  words: number;
  lines: number;
  chars: number;
  estimatedReadSeconds: number;
  toneShifts: number;
  sceneBlocks: number;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      words: 0,
      lines: 0,
      chars: 0,
      estimatedReadSeconds: 0,
      toneShifts: 0,
      sceneBlocks: 0,
    };
  }
  const toneMatches = trimmed.match(/\[tone:\s*[^\]]+\]/gi);
  const toneShifts = toneMatches ? toneMatches.length : 0;
  const sceneBlocks = extractCurlySceneBlocks(trimmed).length;
  const cleanForWords = trimmed
    .replace(/\[tone:\s*[^\]]+\]/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[{}]/g, " ");
  const words = cleanForWords.split(/\s+/).filter(Boolean).length;
  const lines = trimmed
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean).length;
  // Reflective spoken narration averages ~135 wpm (~2.25 words/sec)
  const estimatedReadSeconds = words > 0 ? Math.max(1, Math.round(words / 2.25)) : 0;
  return {
    words,
    lines,
    chars: trimmed.length,
    estimatedReadSeconds,
    toneShifts,
    sceneBlocks,
  };
}

export function deriveTakeFileBaseName(
  scriptText: string,
  voiceName: string,
  createdAt: number
): string {
  const lines = scriptText.split(/\r?\n/);
  let firstLine = "";

  for (const rawLine of lines) {
    const cleaned = rawLine
      .replace(/\[tone:\s*[^\]]+\]/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/[{}]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length > 0) {
      firstLine = cleaned;
      break;
    }
  }

  const sanitized = firstLine
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, "")
    .replace(/[….,!?;:'"`~]+$/g, "")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (sanitized.length > 0) {
    if (sanitized.length <= 80) return sanitized;
    const clipped = sanitized.slice(0, 80);
    const lastSpace = clipped.lastIndexOf(" ");
    return (lastSpace > 24 ? clipped.slice(0, lastSpace) : clipped).trim();
  }

  const dateStamp = new Date(createdAt)
    .toISOString()
    .slice(11, 19)
    .replace(/:/g, "");
  return `daxsh-tts-${voiceName.toLowerCase()}-${dateStamp}`;
}
