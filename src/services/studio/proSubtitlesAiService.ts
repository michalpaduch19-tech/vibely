import { auth } from '../firebase/client';
import {
  buildWordsForCue,
  ProSubtitleCue,
  SubtitleDisplayMode,
} from '../../data/studioSubtitlesPro';

export type CaptionEnhanceAction =
  | 'proofread'
  | 'shorten'
  | 'remove-fillers'
  | 'translate'
  | 'reformat';

async function getIdTokenOrThrow(): Promise<string> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Zaloguj się, aby korzystać z automatycznych napisów AI.');
  }
  return user.getIdToken();
}

function encodeWav16kMono(audioBuffer: AudioBuffer, maxDurationSec = 180): Blob {
  const targetRate = 16000;
  const maxSamples = Math.min(audioBuffer.length, Math.floor(audioBuffer.sampleRate * maxDurationSec));
  const durationSec = maxSamples / audioBuffer.sampleRate;
  const outLength = Math.max(1, Math.floor(durationSec * targetRate));
  const samples = new Float32Array(outLength);
  const channels = audioBuffer.numberOfChannels;
  const ratio = audioBuffer.sampleRate / targetRate;

  for (let i = 0; i < outLength; i += 1) {
    const srcIdx = Math.min(audioBuffer.length - 1, Math.floor(i * ratio));
    let sum = 0;
    for (let ch = 0; ch < channels; ch += 1) {
      sum += audioBuffer.getChannelData(ch)[srcIdx] || 0;
    }
    samples[i] = Math.max(-1, Math.min(1, sum / channels));
  }

  const wavBuffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(wavBuffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, outLength * 2, true);

  let offset = 44;
  for (let i = 0; i < outLength; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error('Nie udało się odczytać ścieżki audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function extractAudioFromMediaFile(
  fileOrUrl: File | string,
  maxDurationSec = 180
): Promise<{ audioBase64: string; mimeType: string; durationSec: number }> {
  let arrayBuf: ArrayBuffer;
  if (fileOrUrl instanceof File) {
    arrayBuf = await fileOrUrl.arrayBuffer();
  } else {
    const resp = await fetch(fileOrUrl);
    if (!resp.ok) {
      throw new Error('Nie można pobrać dźwięku z tego klipu (CORS). Dodaj plik audio ręcznie lub użyj dyktowania.');
    }
    arrayBuf = await resp.arrayBuffer();
  }

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Przeglądarka nie obsługuje dekodowania dźwięku (Web Audio API).');
  }

  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    const durationSec = Math.min(maxDurationSec, decoded.duration);
    const wavBlob = encodeWav16kMono(decoded, maxDurationSec);
    // Safety guard: keep base64 payload within 16MB
    if (wavBlob.size > 11_500_000) {
      const trimmedWav = encodeWav16kMono(decoded, Math.min(maxDurationSec, 120));
      const base64 = await blobToBase64(trimmedWav);
      return { audioBase64: base64, mimeType: 'audio/wav', durationSec: Math.min(120, decoded.duration) };
    }
    const base64 = await blobToBase64(wavBlob);
    return { audioBase64: base64, mimeType: 'audio/wav', durationSec };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export interface TranscribeAiResponse {
  transcript: string;
  detectedLanguage: string;
  cues: ProSubtitleCue[];
}

export async function requestAiTranscribeSubtitles(params: {
  audioBase64?: string;
  mimeType?: string;
  rawTranscript?: string;
  durationSec: number;
  language: string;
  mode: SubtitleDisplayMode;
  detectSpeakers: boolean;
}): Promise<TranscribeAiResponse> {
  const token = await getIdTokenOrThrow();
  const resp = await fetch('/api/studio/ai-transcribe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || 'Błąd automatycznej transkrypcji AI.');
  }

  const cues: ProSubtitleCue[] = (Array.isArray(data.cues) ? data.cues : []).map(
    (c: { id?: string; startTime: number; endTime: number; text: string; speaker?: string }, idx: number) => {
      const id = c.id || `cue_${Date.now().toString(36)}_${idx}`;
      return {
        id,
        startTime: c.startTime,
        endTime: Math.max(c.startTime + 0.35, c.endTime),
        text: c.text,
        speaker: c.speaker,
        language: data.detectedLanguage,
        words: buildWordsForCue(id, c.text, c.startTime, Math.max(c.startTime + 0.35, c.endTime)),
      };
    }
  );

  return {
    transcript: data.transcript || '',
    detectedLanguage: data.detectedLanguage || 'pl',
    cues,
  };
}

export async function requestAiEnhanceCaptions(params: {
  action: CaptionEnhanceAction;
  targetLanguage?: string;
  cues: ProSubtitleCue[];
}): Promise<{ detectedLanguage: string; cues: ProSubtitleCue[] }> {
  const token = await getIdTokenOrThrow();
  const resp = await fetch('/api/studio/ai-captions-enhance', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      action: params.action,
      targetLanguage: params.targetLanguage || 'pl',
      cues: params.cues.map((c) => ({
        startTime: c.startTime,
        endTime: c.endTime,
        text: c.text,
        speaker: c.speaker,
      })),
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || 'Nie udało się poprawić napisów przez AI.');
  }

  const cues: ProSubtitleCue[] = (Array.isArray(data.cues) ? data.cues : []).map(
    (c: { id?: string; startTime: number; endTime: number; text: string; speaker?: string }, idx: number) => {
      const id = c.id || `enh_${Date.now().toString(36)}_${idx}`;
      return {
        id,
        startTime: c.startTime,
        endTime: Math.max(c.startTime + 0.35, c.endTime),
        text: c.text,
        speaker: c.speaker,
        language: data.detectedLanguage,
        words: buildWordsForCue(id, c.text, c.startTime, Math.max(c.startTime + 0.35, c.endTime)),
      };
    }
  );

  return {
    detectedLanguage: data.detectedLanguage || params.targetLanguage || 'pl',
    cues,
  };
}
