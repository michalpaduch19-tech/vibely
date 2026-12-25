import { auth } from '../firebase/client';
import { AppLanguage, VibeMood } from '../../types/vibe';

export class StudioAiApiError extends Error {
  code?: string;
  status?: number;
  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'StudioAiApiError';
    this.code = code;
    this.status = status;
  }
}

export interface StudioAiAssistResult {
  titles: string[];
  descriptions: string[];
  hashtags: string[];
  model?: string;
}

export interface StudioAiStatus {
  configured: boolean;
  provider: string;
  model?: string;
  features?: string[];
}

async function postStudioAi<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const user = auth?.currentUser;
  if (!user) {
    throw new StudioAiApiError(
      'Zaloguj się, aby korzystać z funkcji AI w Vibely Studio.',
      'UNAUTHORIZED',
      401
    );
  }
  const token = await user.getIdToken();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  const payload = (await res.json().catch(() => ({}))) as Partial<T> & {
    error?: string;
    code?: string;
  };

  if (!res.ok) {
    throw new StudioAiApiError(
      payload.error || `HTTP ${res.status}`,
      payload.code,
      res.status
    );
  }

  return payload as T;
}

export async function fetchStudioAiStatus(): Promise<StudioAiStatus> {
  try {
    const res = await fetch('/api/studio/ai-status', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return { configured: false, provider: 'gemini' };
    return (await res.json()) as StudioAiStatus;
  } catch {
    return { configured: false, provider: 'gemini' };
  }
}

export async function requestStudioAiAssist(params: {
  topic?: string;
  title?: string;
  description?: string;
  captions?: string;
  mood?: VibeMood;
  language: AppLanguage;
  musicTitle?: string;
}): Promise<StudioAiAssistResult> {
  const payload = await postStudioAi<Partial<StudioAiAssistResult>>(
    '/api/studio/ai-assist',
    params
  );
  return {
    titles: Array.isArray(payload.titles) ? payload.titles : [],
    descriptions: Array.isArray(payload.descriptions) ? payload.descriptions : [],
    hashtags: Array.isArray(payload.hashtags) ? payload.hashtags : [],
    model: payload.model,
  };
}

export interface StudioAiEditTrimAdvice {
  index: number;
  suggestedDurationSec: number;
  note: string;
}

export interface StudioAiEditVariant {
  name: string;
  styleDescription: string;
  recommendedAspectRatio: '9:16' | '4:5' | '1:1' | '16:9';
  recommendedFilter: 'none' | 'vivid' | 'warm' | 'cool' | 'noir' | 'cinema' | 'vintage' | 'fade';
  recommendedEffect:
    | 'none'
    | 'beauty'
    | 'retro'
    | 'vintage'
    | 'cinematic'
    | 'glow'
    | 'blur'
    | 'glitch'
    | 'neon'
    | 'color'
    | 'light'
    | 'creative';
  recommendedTransition: 'cut' | 'fade' | 'slide-left' | 'slide-up' | 'zoom-fade';
  recommendedCaptionStyle: 'classic' | 'highlight' | 'neon' | 'minimal' | 'bold-box';
  hookTitle: string;
  beatSyncAdvice: string;
  segmentOrder: number[];
  trimAdvice: StudioAiEditTrimAdvice[];
}

export interface StudioAiEditResult {
  summary: string;
  variants: StudioAiEditVariant[];
  model?: string;
}

export async function requestStudioAiEdit(params: {
  segments: Array<{ kind: 'image' | 'video'; durationSeconds: number; label?: string }>;
  goal?: string;
  musicTitle?: string;
  bpm?: number;
  targetDurationSec?: number;
  language: AppLanguage;
}): Promise<StudioAiEditResult> {
  const payload = await postStudioAi<Partial<StudioAiEditResult>>(
    '/api/studio/ai-edit',
    params
  );
  return {
    summary: typeof payload.summary === 'string' ? payload.summary : '',
    variants: Array.isArray(payload.variants) ? payload.variants : [],
    model: payload.model,
  };
}

export interface StudioAiScriptBeat {
  timeSec: number;
  timeLabel: string;
  visual: string;
  voiceover: string;
}

export interface StudioAiScriptResult {
  hook: string;
  cta: string;
  beats: StudioAiScriptBeat[];
  model?: string;
}

export async function requestStudioAiScript(params: {
  topic: string;
  mood?: VibeMood;
  targetDurationSec: number;
  language: AppLanguage;
}): Promise<StudioAiScriptResult> {
  const payload = await postStudioAi<Partial<StudioAiScriptResult>>(
    '/api/studio/ai-script',
    params
  );
  return {
    hook: typeof payload.hook === 'string' ? payload.hook : '',
    cta: typeof payload.cta === 'string' ? payload.cta : '',
    beats: Array.isArray(payload.beats) ? payload.beats : [],
    model: payload.model,
  };
}

export interface StudioAiChapter {
  timeSec: number;
  timeLabel: string;
  title: string;
  note: string;
}

export interface StudioAiChaptersResult {
  summary: string;
  chapters: StudioAiChapter[];
  model?: string;
}

export async function requestStudioAiChapters(params: {
  segments: Array<{ kind: 'image' | 'video'; durationSeconds: number; label?: string }>;
  captions?: string;
  title?: string;
  goal?: string;
  totalDurationSec: number;
  language: AppLanguage;
}): Promise<StudioAiChaptersResult> {
  const payload = await postStudioAi<Partial<StudioAiChaptersResult>>(
    '/api/studio/ai-chapters',
    params
  );
  return {
    summary: typeof payload.summary === 'string' ? payload.summary : '',
    chapters: Array.isArray(payload.chapters) ? payload.chapters : [],
    model: payload.model,
  };
}

export interface StudioAiReviewResult {
  overallScore: number;
  hookScore: number;
  pacingScore: number;
  structureScore: number;
  verdict: string;
  strengths: string[];
  improvements: Array<{ area: string; action: string }>;
  model?: string;
}

export async function requestStudioAiReview(params: {
  title?: string;
  description?: string;
  captions?: string;
  goal?: string;
  totalDurationSec: number;
  clipCount: number;
  hasMusic: boolean;
  hasTextLayers: boolean;
  language: AppLanguage;
}): Promise<StudioAiReviewResult> {
  const payload = await postStudioAi<Partial<StudioAiReviewResult>>(
    '/api/studio/ai-review',
    params
  );
  return {
    overallScore: typeof payload.overallScore === 'number' ? payload.overallScore : 0,
    hookScore: typeof payload.hookScore === 'number' ? payload.hookScore : 0,
    pacingScore: typeof payload.pacingScore === 'number' ? payload.pacingScore : 0,
    structureScore: typeof payload.structureScore === 'number' ? payload.structureScore : 0,
    verdict: typeof payload.verdict === 'string' ? payload.verdict : '',
    strengths: Array.isArray(payload.strengths) ? payload.strengths : [],
    improvements: Array.isArray(payload.improvements) ? payload.improvements : [],
    model: payload.model,
  };
}
