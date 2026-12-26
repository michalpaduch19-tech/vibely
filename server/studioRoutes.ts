import process from 'node:process';
import express from 'express';
import type { Request, Response } from 'express';
import { Router } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';
import { getFirestoreDoc, type FirestoreConfig } from './firestoreRest.ts';

const BOOTSTRAP_ADMIN_EMAIL = 'michalpaduch19@gmail.com';

const STUDIO_LANGUAGE_NAMES: Record<string, string> = {
  pl: 'Polish (Polski)',
  en: 'English',
  de: 'German (Deutsch)',
  es: 'Spanish (Español)',
  it: 'Italian (Italiano)',
  uk: 'Ukrainian (Українська)',
  pt: 'Portuguese (Português)',
  nl: 'Dutch (Nederlands)',
  cs: 'Czech (Čeština)',
  sk: 'Slovak (Slovenčina)',
  bg: 'Bulgarian (Български)',
  hr: 'Croatian (Hrvatski)',
  tr: 'Turkish (Türkçe)',
  sv: 'Swedish (Svenska)',
  no: 'Norwegian (Norsk)',
  da: 'Danish (Dansk)',
  fi: 'Finnish (Suomi)',
  el: 'Greek (Ελληνικά)',
  ro: 'Romanian (Română)',
  hu: 'Hungarian (Magyar)',
  zh: 'Chinese Simplified (简体中文)',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
  hi: 'Hindi (हिन्दी)',
  vi: 'Vietnamese (Tiếng Việt)',
  id: 'Indonesian (Bahasa Indonesia)',
  th: 'Thai (ไทย)',
  ar: 'Arabic (العربية)',
  ru: 'Russian (Русский)',
  fr: 'French (Français)',
  ca: 'Catalan (Català)',
  et: 'Estonian (Eesti)',
  lt: 'Lithuanian (Lietuvių)',
  lv: 'Latvian (Latviešu)',
  sl: 'Slovenian (Slovenščina)',
  sr: 'Serbian (Српски)',
  bs: 'Bosnian (Bosanski)',
  mk: 'Macedonian (Македонски)',
  sq: 'Albanian (Shqip)',
  is: 'Icelandic (Íslenska)',
  ga: 'Irish (Gaeilge)',
  ms: 'Malay (Bahasa Melayu)',
  tl: 'Filipino / Tagalog',
  he: 'Hebrew (עברית)',
  fa: 'Persian / Farsi (فارسی)',
  bn: 'Bengali (বাংলা)',
  ur: 'Urdu (اردو)',
  sw: 'Swahili (Kiswahili)',
  ta: 'Tamil (தமிழ்)',
  ka: 'Georgian (ქართული)',
};

function normalizeStudioLangCode(raw: string): string {
  const clean = (raw || '').trim().toLowerCase().split(/[-_]/)[0];
  return STUDIO_LANGUAGE_NAMES[clean] ? clean : 'en';
}

function resolveStudioLanguageLabel(raw: string): string {
  const clean = (raw || '').trim().toLowerCase().split(/[-_]/)[0];
  return STUDIO_LANGUAGE_NAMES[clean] || raw || 'English';
}

function resolveRequestStudioLang(bodyLang: unknown, acceptLanguage: unknown): string {
  if (typeof bodyLang === 'string' && bodyLang.trim()) {
    return bodyLang.trim().toLowerCase();
  }
  if (typeof acceptLanguage === 'string' && acceptLanguage.trim()) {
    const first = acceptLanguage.split(',')[0]?.split(';')[0]?.trim().toLowerCase();
    if (first) return first.split(/[-_]/)[0];
  }
  return 'en';
}

function extractBearerToken(req: Request): string | null {
  const raw = req.headers.authorization;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const token = raw.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

const AI_ASSIST_SCHEMA = {
  type: 'object',
  properties: {
    titles: {
      type: 'array',
      items: { type: 'string' },
      description: '3 catchy short video titles (max 70 chars each).',
    },
    descriptions: {
      type: 'array',
      items: { type: 'string' },
      description: '2 engaging short-video reel descriptions with a subtle call to action (max 240 chars each).',
    },
    hashtags: {
      type: 'array',
      items: { type: 'string' },
      description: '8 relevant lowercase hashtags without the # symbol.',
    },
  },
  required: ['titles', 'descriptions', 'hashtags'],
} as const;

const AI_EDIT_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Brief summary of the recommended edit strategy.',
    },
    variants: {
      type: 'array',
      description: '2 distinct intelligent edit variants.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          styleDescription: { type: 'string' },
          recommendedAspectRatio: {
            type: 'string',
            enum: ['9:16', '4:5', '1:1', '16:9'],
          },
          recommendedFilter: {
            type: 'string',
            enum: ['none', 'vivid', 'warm', 'cool', 'noir', 'cinema', 'vintage', 'fade'],
          },
          recommendedEffect: {
            type: 'string',
            enum: ['none', 'beauty', 'retro', 'vintage', 'cinematic', 'glow', 'blur', 'glitch', 'neon', 'color', 'light', 'creative'],
          },
          recommendedTransition: {
            type: 'string',
            enum: ['cut', 'fade', 'slide-left', 'slide-up', 'zoom-fade'],
          },
          recommendedCaptionStyle: {
            type: 'string',
            enum: ['classic', 'highlight', 'neon', 'minimal', 'bold-box'],
          },
          hookTitle: { type: 'string' },
          beatSyncAdvice: { type: 'string' },
          segmentOrder: {
            type: 'array',
            items: { type: 'integer' },
            description: '0-based indexes describing the suggested order of the provided clips.',
          },
          trimAdvice: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                index: { type: 'integer' },
                suggestedDurationSec: { type: 'number' },
                note: { type: 'string' },
              },
              required: ['index', 'suggestedDurationSec', 'note'],
            },
          },
        },
        required: [
          'name',
          'styleDescription',
          'recommendedAspectRatio',
          'recommendedFilter',
          'recommendedEffect',
          'recommendedTransition',
          'recommendedCaptionStyle',
          'hookTitle',
          'beatSyncAdvice',
          'segmentOrder',
          'trimAdvice',
        ],
      },
    },
  },
  required: ['summary', 'variants'],
} as const;

const AI_SCRIPT_SCHEMA = {
  type: 'object',
  properties: {
    hook: { type: 'string', description: 'Opening 3-second attention hook.' },
    cta: { type: 'string', description: 'Natural closing call to action.' },
    beats: {
      type: 'array',
      description: 'Timed scenes/beats spanning the full target video duration.',
      items: {
        type: 'object',
        properties: {
          timeSec: { type: 'number' },
          timeLabel: { type: 'string', description: 'MM:SS timestamp' },
          visual: { type: 'string', description: 'Short camera/visual instruction.' },
          voiceover: { type: 'string', description: 'Spoken line or caption text.' },
        },
        required: ['timeSec', 'timeLabel', 'visual', 'voiceover'],
      },
    },
  },
  required: ['hook', 'cta', 'beats'],
} as const;

const AI_CHAPTERS_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    chapters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          timeSec: { type: 'number' },
          timeLabel: { type: 'string', description: 'MM:SS timestamp' },
          title: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['timeSec', 'timeLabel', 'title', 'note'],
      },
    },
  },
  required: ['summary', 'chapters'],
} as const;

const AI_REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    overallScore: { type: 'integer' },
    hookScore: { type: 'integer' },
    pacingScore: { type: 'integer' },
    structureScore: { type: 'integer' },
    verdict: { type: 'string' },
    strengths: {
      type: 'array',
      items: { type: 'string' },
    },
    improvements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          area: { type: 'string' },
          action: { type: 'string' },
        },
        required: ['area', 'action'],
      },
    },
  },
  required: [
    'overallScore',
    'hookScore',
    'pacingScore',
    'structureScore',
    'verdict',
    'strengths',
    'improvements',
  ],
} as const;

let cachedAiClient: GoogleGenAI | null = null;
let cachedAudioAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (cachedAiClient && cachedApiKey === apiKey) {
    return cachedAiClient;
  }
  cachedApiKey = apiKey;
  cachedAiClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  cachedAudioAiClient = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return cachedAiClient;
}

function getAudioGeminiClient(): GoogleGenAI | null {
  getGeminiClient();
  return cachedAudioAiClient;
}

const AI_SUBTITLE_CUES_SCHEMA = {
  type: 'object',
  properties: {
    detectedLanguage: { type: 'string' },
    cues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          startTime: { type: 'number' },
          endTime: { type: 'number' },
          text: { type: 'string' },
          speaker: { type: 'string' },
        },
        required: ['startTime', 'endTime', 'text'],
      },
    },
  },
  required: ['detectedLanguage', 'cues'],
} as const;

function isFutureIsoOrDate(value: unknown): boolean {
  if (!value) return false;
  const ms = new Date(String(value)).getTime();
  return Number.isFinite(ms) && ms > Date.now();
}

export function createStudioRouter(config: FirestoreConfig): Router {
  const router = Router();
  const isFirebaseConfigured = Boolean(
    config.projectId && config.projectId !== 'remixed-project-id'
  );

  const adminApp = isFirebaseConfigured
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: config.projectId })
    : null;
  const adminAuth = adminApp ? getAuth(adminApp) : null;

  async function verifyCaller(
    req: Request,
    res: Response,
    requirePremium: boolean
  ): Promise<{ uid: string; email?: string; idToken: string } | null> {
    if (!adminAuth || !isFirebaseConfigured) {
      res.status(503).json({
        error: 'Autoryzacja Firebase nie jest skonfigurowana na serwerze.',
        code: 'FIREBASE_UNCONFIGURED',
      });
      return null;
    }

    const idToken = extractBearerToken(req);
    if (!idToken) {
      res.status(401).json({
        error: 'Zaloguj się, aby korzystać z funkcji AI w Vibely Studio.',
        code: 'UNAUTHORIZED',
      });
      return null;
    }

    let decoded: { uid: string; email?: string; email_verified?: boolean };
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
      res.status(401).json({
        error: 'Sesja wygasła lub token jest nieprawidłowy. Zaloguj się ponownie.',
        code: 'INVALID_TOKEN',
      });
      return null;
    }

    if (requirePremium) {
      const emailLower = (decoded.email || '').trim().toLowerCase();
      const isBootstrapAdmin = Boolean(decoded.email_verified) && emailLower === BOOTSTRAP_ADMIN_EMAIL;
      if (!isBootstrapAdmin) {
        const [adminRoleDoc, modRoleDoc, userDoc, subDoc] = await Promise.all([
          getFirestoreDoc(config, idToken, 'admins', decoded.uid).catch(() => null),
          getFirestoreDoc(config, idToken, 'moderators', decoded.uid).catch(() => null),
          getFirestoreDoc(config, idToken, 'users', decoded.uid).catch(() => null),
          getFirestoreDoc(config, idToken, 'subscriptions', decoded.uid).catch(() => null),
        ]);
        const isStaff = Boolean(adminRoleDoc || modRoleDoc);
        const userActive =
          userDoc?.data?.premiumStatus === 'active' &&
          isFutureIsoOrDate(userDoc?.data?.premiumExpiresAt);
        const subStatus = String(subDoc?.data?.status ?? '');
        const subActive =
          (subStatus === 'active' || subStatus === 'cancelled') &&
          isFutureIsoOrDate(subDoc?.data?.expiresAt);

        if (!isStaff && !userActive && !subActive) {
          res.status(402).json({
            error: 'Ten moduł Vibely AI Editor jest dostępny w planie Vibely Premium.',
            code: 'PREMIUM_REQUIRED',
          });
          return null;
        }
      }
    }

    return { uid: decoded.uid, email: decoded.email, idToken };
  }

  function requireGemini(res: Response): GoogleGenAI | null {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Usługa AI nie jest jeszcze skonfigurowana (brak klucza GEMINI_API_KEY na serwerze).',
        code: 'GEMINI_KEY_MISSING',
      });
      return null;
    }
    return ai;
  }

  router.get('/ai-status', (_req: Request, res: Response) => {
    const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
    res.json({
      configured,
      provider: 'gemini',
      model: 'gemini-helium',
      features: [
        'ai-assist',
        'ai-edit',
        'ai-script',
        'ai-chapters',
        'ai-review',
        'ai-transcribe',
        'ai-captions-enhance',
      ],
    });
  });

  // Free basic copy assist (titles, descriptions, hashtags)
  router.post('/ai-assist', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req, res, false);
    if (!caller) return;
    const ai = requireGemini(res);
    if (!ai) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const rawTopic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 600) : '';
    const rawCaptions = typeof body.captions === 'string' ? body.captions.trim().slice(0, 4000) : '';
    const rawTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
    const rawDescription =
      typeof body.description === 'string' ? body.description.trim().slice(0, 1200) : '';
    const rawMood = typeof body.mood === 'string' ? body.mood.trim().slice(0, 40) : 'Creative';
    const rawLang = resolveRequestStudioLang(body.language, req.headers['accept-language']);
    const musicTitle =
      typeof body.musicTitle === 'string' ? body.musicTitle.trim().slice(0, 120) : '';
    const targetLangLabel = resolveStudioLanguageLabel(rawLang);

    const combinedContext = [
      rawTitle ? `Current title: ${rawTitle}` : '',
      rawTopic ? `Topic / prompt: ${rawTopic}` : '',
      rawDescription ? `Current description: ${rawDescription}` : '',
      rawCaptions ? `Captions / transcript:\n${rawCaptions}` : '',
      musicTitle ? `Background music: ${musicTitle}` : '',
      `Mood: ${rawMood}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    if (!rawTopic && !rawCaptions && !rawTitle && !rawDescription) {
      res.status(400).json({
        error: 'Wpisz temat filmu, opis lub napisy, aby AI mogło przygotować propozycje.',
        code: 'EMPTY_CONTEXT',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are a creative video strategist for Vibely Studio (30s reels up to 5-minute videos).
Generate natural, engaging, authentic suggestions in ${targetLangLabel} language.
Do not use spammy clickbait, fake promises, or brackets/placeholders.
Hashtags must be lowercase alphanumeric words without the # symbol.`,
        input: `Based on the following video context, propose 3 punchy titles, 2 engaging descriptions, and 8 relevant hashtags in ${targetLangLabel}:\n\n${combinedContext}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_ASSIST_SCHEMA,
        },
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Model AI zwrócił pustą odpowiedź. Spróbuj ponownie.',
          code: 'EMPTY_AI_RESPONSE',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        titles?: unknown;
        descriptions?: unknown;
        hashtags?: unknown;
      };

      const titles = Array.isArray(parsed.titles)
        ? parsed.titles
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((s) => s.trim().slice(0, 80))
            .slice(0, 4)
        : [];
      const descriptions = Array.isArray(parsed.descriptions)
        ? parsed.descriptions
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((s) => s.trim().slice(0, 300))
            .slice(0, 3)
        : [];
      const hashtags = Array.isArray(parsed.hashtags)
        ? parsed.hashtags
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((s) =>
              s
                .trim()
                .replace(/^#+/, '')
                .toLowerCase()
                .replace(/[^a-ząćęłńóśźż0-9_]/gi, '')
                .slice(0, 32)
            )
            .filter(Boolean)
            .slice(0, 12)
        : [];

      res.json({
        titles,
        descriptions,
        hashtags: Array.from(new Set(hashtags)),
        model: 'gemini-helium',
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Nie udało się wygenerować propozycji AI.';
      console.error('[studio/ai-assist] Gemini error:', message);
      res.status(502).json({
        error: `Błąd usługi AI: ${message}`,
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  // PREMIUM: Multi-variant AI Smart Edit
  router.post('/ai-edit', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req, res, true);
    if (!caller) return;
    const ai = requireGemini(res);
    if (!ai) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const rawSegments = Array.isArray(body.segments) ? body.segments : [];
    const goal = typeof body.goal === 'string' ? body.goal.trim().slice(0, 400) : '';
    const musicTitle =
      typeof body.musicTitle === 'string' ? body.musicTitle.trim().slice(0, 120) : '';
    const bpm = typeof body.bpm === 'number' && Number.isFinite(body.bpm) ? body.bpm : 0;
    const targetDurationSec =
      typeof body.targetDurationSec === 'number' && Number.isFinite(body.targetDurationSec)
        ? Math.min(300, Math.max(10, Math.round(body.targetDurationSec)))
        : 60;
    const rawLang = resolveRequestStudioLang(body.language, req.headers['accept-language']);
    const targetLangLabel = resolveStudioLanguageLabel(rawLang);

    const compactSegs = rawSegments.slice(0, 40).map((s, idx) => {
      const obj = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
      return {
        index: idx,
        kind: obj.kind === 'image' ? 'image' : 'video',
        durationSec:
          typeof obj.durationSeconds === 'number' && Number.isFinite(obj.durationSeconds)
            ? Number(Math.min(300, Math.max(0.5, obj.durationSeconds)).toFixed(1))
            : 4,
        label: typeof obj.label === 'string' ? obj.label.slice(0, 60) : `Clip ${idx + 1}`,
      };
    });

    if (compactSegs.length === 0) {
      res.status(400).json({
        error: 'Dodaj najpierw przynajmniej jeden film lub zdjęcie do osi czasu.',
        code: 'NO_SEGMENTS',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are Vibely AI Edit, an expert video editor handling both 30-second reels and 5-minute videos.
Propose 2 practical, high-retention edit variants in ${targetLangLabel}.
Every segment index in segmentOrder and trimAdvice MUST be a valid 0-based index between 0 and ${compactSegs.length - 1}.
Keep trim durations realistic (between 1 and the clip duration).`,
        input: `Target format duration: ${targetDurationSec}s.\nClips on timeline:\n${JSON.stringify(
          compactSegs,
          null,
          2
        )}\n\nUser goal: ${
          goal || 'Dynamic engaging video'
        }\nMusic: ${musicTitle || 'None selected'}${bpm > 0 ? ` (${bpm} BPM)` : ''}\nRespond in ${targetLangLabel}.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_EDIT_SCHEMA,
        },
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Model AI zwrócił pustą odpowiedź.',
          code: 'EMPTY_AI_RESPONSE',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        summary?: string;
        variants?: unknown[];
      };

      res.json({
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        variants: Array.isArray(parsed.variants) ? parsed.variants.slice(0, 3) : [],
        model: 'gemini-helium',
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Nie udało się przygotować montażu AI.';
      console.error('[studio/ai-edit] Gemini error:', message);
      res.status(502).json({
        error: `Błąd usługi AI: ${message}`,
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  // PREMIUM: AI Timed Script & Hook Generator (30s to 5 min)
  router.post('/ai-script', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req, res, true);
    if (!caller) return;
    const ai = requireGemini(res);
    if (!ai) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 600) : '';
    const mood = typeof body.mood === 'string' ? body.mood.trim().slice(0, 40) : 'Creative';
    const targetDurationSec =
      typeof body.targetDurationSec === 'number' && Number.isFinite(body.targetDurationSec)
        ? Math.min(300, Math.max(15, Math.round(body.targetDurationSec)))
        : 30;
    const rawLang = resolveRequestStudioLang(body.language, req.headers['accept-language']);
    const targetLangLabel = resolveStudioLanguageLabel(rawLang);

    if (!topic) {
      res.status(400).json({
        error: 'Wpisz temat lub cel filmu, aby AI napisało scenariusz.',
        code: 'EMPTY_TOPIC',
      });
      return;
    }

    const beatCountHint =
      targetDurationSec <= 40 ? '4-6' : targetDurationSec <= 90 ? '6-8' : targetDurationSec <= 180 ? '8-10' : '10-12';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are a top video scriptwriter for Vibely Studio.
Write a crisp, natural, high-retention timed script in ${targetLangLabel} tailored to exactly ${targetDurationSec} seconds.
Provide ${beatCountHint} timed beats with realistic MM:SS timestamps from 00:00 up to the end.
Keep voiceover lines spoken and easy to read on screen as captions.`,
        input: `Topic: ${topic}\nMood: ${mood}\nTarget video duration: ${targetDurationSec} seconds.\nRespond in ${targetLangLabel}.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_SCRIPT_SCHEMA,
        },
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model AI zwrócił pustą odpowiedź.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        hook?: string;
        cta?: string;
        beats?: unknown[];
      };

      res.json({
        hook: typeof parsed.hook === 'string' ? parsed.hook.trim() : '',
        cta: typeof parsed.cta === 'string' ? parsed.cta.trim() : '',
        beats: Array.isArray(parsed.beats) ? parsed.beats.slice(0, 14) : [],
        model: 'gemini-helium',
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Nie udało się wygenerować scenariusza AI.';
      console.error('[studio/ai-script] Gemini error:', message);
      res.status(502).json({
        error: `Błąd usługi AI: ${message}`,
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  // PREMIUM: AI Chapters & Scene Breakdown Generator (great for 1–5 min videos)
  router.post('/ai-chapters', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req, res, true);
    if (!caller) return;
    const ai = requireGemini(res);
    if (!ai) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const rawSegments = Array.isArray(body.segments) ? body.segments : [];
    const captions = typeof body.captions === 'string' ? body.captions.trim().slice(0, 4000) : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
    const goal = typeof body.goal === 'string' ? body.goal.trim().slice(0, 400) : '';
    const totalDurationSec =
      typeof body.totalDurationSec === 'number' && Number.isFinite(body.totalDurationSec)
        ? Math.min(300, Math.max(10, Math.round(body.totalDurationSec)))
        : 60;
    const rawLang = resolveRequestStudioLang(body.language, req.headers['accept-language']);
    const targetLangLabel = resolveStudioLanguageLabel(rawLang);

    const compactSegs = rawSegments.slice(0, 40).map((s, idx) => {
      const obj = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
      return {
        index: idx,
        kind: obj.kind === 'image' ? 'image' : 'video',
        durationSec:
          typeof obj.durationSeconds === 'number' && Number.isFinite(obj.durationSeconds)
            ? Number(obj.durationSeconds.toFixed(1))
            : 4,
        label: typeof obj.label === 'string' ? obj.label.slice(0, 60) : `Clip ${idx + 1}`,
      };
    });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are a video chapter strategist for Vibely Studio.
Create clean, viewer-friendly timestamped chapters in ${targetLangLabel} covering 00:00 up to ${totalDurationSec} seconds.`,
        input: `Title: ${title || 'Untitled'}\nGoal: ${goal || 'Engaging video'}\nTotal duration: ${totalDurationSec}s\nClips: ${JSON.stringify(
          compactSegs
        )}\nCaptions/transcript:\n${captions || '(none)'}\nRespond in ${targetLangLabel}.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_CHAPTERS_SCHEMA,
        },
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model AI zwrócił pustą odpowiedź.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        summary?: string;
        chapters?: unknown[];
      };

      res.json({
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        chapters: Array.isArray(parsed.chapters) ? parsed.chapters.slice(0, 14) : [],
        model: 'gemini-helium',
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Nie udało się wygenerować rozdziałów AI.';
      console.error('[studio/ai-chapters] Gemini error:', message);
      res.status(502).json({
        error: `Błąd usługi AI: ${message}`,
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  // PREMIUM: AI Retention & Viral Score Review
  router.post('/ai-review', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req, res, true);
    if (!caller) return;
    const ai = requireGemini(res);
    if (!ai) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 1200) : '';
    const captions = typeof body.captions === 'string' ? body.captions.trim().slice(0, 3000) : '';
    const goal = typeof body.goal === 'string' ? body.goal.trim().slice(0, 400) : '';
    const totalDurationSec =
      typeof body.totalDurationSec === 'number' && Number.isFinite(body.totalDurationSec)
        ? Math.min(300, Math.max(5, Math.round(body.totalDurationSec)))
        : 30;
    const clipCount =
      typeof body.clipCount === 'number' && Number.isFinite(body.clipCount)
        ? Math.max(0, Math.min(100, Math.round(body.clipCount)))
        : 0;
    const hasMusic = body.hasMusic === true;
    const hasCaptions = captions.trim().length > 0;
    const hasTextLayers = body.hasTextLayers === true;
    const rawLang = resolveRequestStudioLang(body.language, req.headers['accept-language']);
    const targetLangLabel = resolveStudioLanguageLabel(rawLang);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are a brutally honest, constructive retention coach for Vibely Studio videos (30s reels and 1–5 min videos).
Score realistically from 0 to 100 and give 2-4 strengths plus 3-5 concrete, actionable improvements in ${targetLangLabel}.`,
        input: `Video stats: duration=${totalDurationSec}s, clips=${clipCount}, music=${hasMusic}, captions=${hasCaptions}, textLayers=${hasTextLayers}\nTitle: ${
          title || '(none)'
        }\nGoal: ${goal || '(none)'}\nDescription: ${
          description || '(none)'
        }\nCaptions:\n${captions || '(none)'}\nRespond in ${targetLangLabel}.`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_REVIEW_SCHEMA,
        },
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Model AI zwrócił pustą odpowiedź.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        overallScore?: number;
        hookScore?: number;
        pacingScore?: number;
        structureScore?: number;
        verdict?: string;
        strengths?: unknown[];
        improvements?: unknown[];
      };

      const clampScore = (v: unknown) =>
        typeof v === 'number' && Number.isFinite(v)
          ? Math.min(100, Math.max(0, Math.round(v)))
          : 70;

      res.json({
        overallScore: clampScore(parsed.overallScore),
        hookScore: clampScore(parsed.hookScore),
        pacingScore: clampScore(parsed.pacingScore),
        structureScore: clampScore(parsed.structureScore),
        verdict: typeof parsed.verdict === 'string' ? parsed.verdict : '',
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 6) : [],
        improvements: Array.isArray(parsed.improvements)
          ? parsed.improvements.slice(0, 6)
          : [],
        model: 'gemini-helium',
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Nie udało się przeprowadzić oceny AI.';
      console.error('[studio/ai-review] Gemini error:', message);
      res.status(502).json({
        error: `Błąd usługi AI: ${message}`,
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  const transcribeJsonParser = express.json({ limit: '18mb' });

  // Real Audio Transcription via Gemini 3.5 Transcribe (v1beta) + Smart Timestamped Segmentation
  router.post('/ai-transcribe', transcribeJsonParser, async (req: Request, res: Response) => {
    const caller = await verifyCaller(req, res, false);
    if (!caller) return;
    const ai = requireGemini(res);
    const audioAi = getAudioGeminiClient();
    if (!ai || !audioAi) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : 'audio/wav';
    const rawTranscriptInput =
      typeof body.rawTranscript === 'string' ? body.rawTranscript.trim().slice(0, 12000) : '';
    const durationSec =
      typeof body.durationSec === 'number' && Number.isFinite(body.durationSec)
        ? Math.min(600, Math.max(2, body.durationSec))
        : 30;
    const language = typeof body.language === 'string' ? body.language.trim() : 'auto';
    const mode =
      typeof body.mode === 'string' &&
      ['sentence', 'short-chunks', 'word-by-word', 'tiktok-dynamic'].includes(body.mode)
        ? body.mode
        : 'short-chunks';
    const detectSpeakers = body.detectSpeakers === true;

    const allowedAudioMimes = [
      'audio/wav',
      'audio/mp3',
      'audio/mpeg',
      'audio/webm',
      'audio/ogg',
      'audio/mp4',
      'audio/m4a',
      'audio/aac',
    ];
    const safeMime = allowedAudioMimes.includes(rawMime) ? rawMime : 'audio/wav';

    try {
      let transcriptText = rawTranscriptInput;

      if (!transcriptText) {
        if (!audioBase64 || audioBase64.length < 100) {
          res.status(400).json({
            error: 'Nie wykryto ścieżki dźwiękowej. Dodaj film z dźwiękiem lub plik audio.',
            code: 'MISSING_AUDIO',
          });
          return;
        }
        if (audioBase64.length > 22_000_000) {
          res.status(413).json({
            error: 'Plik audio jest zbyt duży (maks. ok. 16 MB). Skróć nagranie i spróbuj ponownie.',
            code: 'AUDIO_TOO_LARGE',
          });
          return;
        }
        const transcribePrompt =
          language && language !== 'auto'
            ? `Transcribe this audio verbatim in ${resolveStudioLanguageLabel(language)} (${language}) with natural punctuation, question marks, and clear paragraph breaks for speaker changes.`
            : 'Detect the spoken language automatically (among Polish, English, German, Spanish, Italian, Ukrainian, Portuguese, Dutch, Czech, Slovak, Bulgarian, Croatian, Turkish, Swedish, Norwegian, Danish, Finnish, Greek, Romanian, Hungarian, Chinese, Japanese, Korean, Hindi, Vietnamese, Indonesian, Thai, Arabic, Russian, French, Catalan, Estonian, Lithuanian, Latvian, Slovenian, Serbian, Bosnian, Macedonian, Albanian, Icelandic, Irish, Malay, Filipino, Hebrew, Persian, Bengali, Urdu, Swahili, Tamil, Georgian, or any other spoken language) and transcribe this audio verbatim with natural punctuation, question marks, and clear breaks for speaker changes.';

        const transRes = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: audioBase64,
              mime_type: safeMime,
            },
            {
              type: 'text',
              text: transcribePrompt,
            },
          ],
          store: false,
        });
        transcriptText = (transRes.output_text || '').trim();
      }

      if (!transcriptText) {
        res.status(422).json({
          error: 'Nie udało się rozpoznać mowy w nagraniu. Sprawdź, czy dźwięk jest wyraźny.',
          code: 'EMPTY_TRANSCRIPT',
        });
        return;
      }

      const modeRules =
        mode === 'tiktok-dynamic'
          ? 'Split into punchy 2-4 word viral TikTok/Reels subtitle cues.'
          : mode === 'word-by-word'
          ? 'Split into short 1-2 word rhythmic cues.'
          : mode === 'short-chunks'
          ? 'Split into concise 4-7 word subtitle chunks easy to read on mobile.'
          : 'Split into natural full sentences with proper punctuation and questions.';

      const segmentRes = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are a professional subtitle timing editor.
Given a verbatim transcript and total video duration (${durationSec.toFixed(1)}s), return synchronized subtitle cues strictly inside [0, ${durationSec.toFixed(1)}].
Rules:
- Keep the exact spoken language (${language === 'auto' ? 'auto-detect from transcript and return its 2-letter ISO 639-1 code in detectedLanguage' : `${resolveStudioLanguageLabel(language)} — return "${normalizeStudioLangCode(language)}" in detectedLanguage`}).
- Preserve meaning accurately and keep natural punctuation (?, !, , .).
- ${modeRules}
- ${detectSpeakers ? 'Identify distinct speakers using natural labels in the detected language (e.g. "Mówca 1", "Mówca 2" for Polish, "Speaker 1", "Speaker 2" for English) if multiple voices/turns exist.' : 'Omit speaker field unless clearly marked.'}
- Ensure cues never overlap and startTime < endTime.`,
        input: `Duration: ${durationSec.toFixed(1)} seconds\nTranscript:\n${transcriptText.slice(0, 10000)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_SUBTITLE_CUES_SCHEMA,
        },
      });

      const rawJson = (segmentRes.output_text || '').trim();
      const parsed = JSON.parse(rawJson || '{}') as {
        detectedLanguage?: string;
        cues?: Array<{
          startTime?: number;
          endTime?: number;
          text?: string;
          speaker?: string;
        }>;
      };

      const rawCues = Array.isArray(parsed.cues) ? parsed.cues : [];
      const cues = rawCues
        .filter((c) => typeof c?.text === 'string' && c.text.trim().length > 0)
        .map((c, idx) => {
          const start =
            typeof c.startTime === 'number' && Number.isFinite(c.startTime)
              ? Math.max(0, Math.min(durationSec - 0.2, Number(c.startTime.toFixed(2))))
              : Number(((idx / Math.max(1, rawCues.length)) * durationSec).toFixed(2));
          const end =
            typeof c.endTime === 'number' && Number.isFinite(c.endTime)
              ? Math.max(start + 0.35, Math.min(durationSec, Number(c.endTime.toFixed(2))))
              : Number(Math.min(durationSec, start + 2.2).toFixed(2));
          return {
            id: `ai_cue_${Date.now().toString(36)}_${idx}`,
            startTime: start,
            endTime: end,
            text: c.text!.trim(),
            speaker:
              detectSpeakers && typeof c.speaker === 'string' && c.speaker.trim()
                ? c.speaker.trim().slice(0, 24)
                : undefined,
          };
        });

      res.json({
        transcript: transcriptText,
        detectedLanguage: normalizeStudioLangCode(parsed.detectedLanguage || (language === 'auto' ? 'pl' : language)),
        cues,
        model: 'gemini-3.5-transcribe',
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Błąd podczas automatycznej transkrypcji AI.';
      console.error('[studio/ai-transcribe] Gemini error:', message);
      res.status(502).json({
        error: `Błąd usługi transkrypcji AI: ${message}`,
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  // AI Subtitle Enhancement: proofread, punctuate, shorten, remove fillers, translate, reformat
  router.post('/ai-captions-enhance', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req, res, false);
    if (!caller) return;
    const ai = requireGemini(res);
    if (!ai) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action.trim() : 'proofread';
    const targetLanguage =
      typeof body.targetLanguage === 'string' ? body.targetLanguage.trim().slice(0, 32) : 'pl';
    const cuesInput = Array.isArray(body.cues) ? body.cues.slice(0, 250) : [];

    if (cuesInput.length === 0) {
      res.status(400).json({ error: 'Brak napisów do poprawienia.', code: 'EMPTY_CUES' });
      return;
    }

    const normalizedTargetLang = normalizeStudioLangCode(targetLanguage);
    const targetLangLabel = resolveStudioLanguageLabel(normalizedTargetLang);

    const actionPrompt = (() => {
      switch (action) {
        case 'remove-fillers':
          return 'Remove filler words and hesitations (e.g., "yyy", "eee", "no wiesz", "um", "uh", "like" stutters) while preserving the exact meaning and speaker voice. Keep timestamps accurate.';
        case 'shorten':
          return 'Split or tighten long subtitle lines into crisp, punchy short-video chunks (max 4-6 words per cue) while keeping timestamps inside the original range.';
        case 'translate':
          return `Translate every subtitle cue accurately into ${targetLangLabel} (ISO code "${normalizedTargetLang}").
CRITICAL SYNCHRONIZATION RULE: Return EXACTLY ${cuesInput.length} cues in the EXACT SAME order, preserving each cue's startTime, endTime, and speaker verbatim so the translation stays perfectly synchronized with the audio track.
Preserve natural tone, idioms, script (including RTL scripts like Arabic, Hebrew, Persian, Urdu), and punctuation.`;
        case 'reformat':
          return 'Optimize line breaks, question marks, pauses, and readability for vertical Reels/TikTok/Shorts videos without changing the meaning.';
        case 'proofread':
        default:
          return 'Fix spelling errors, transcription mistakes, grammar, capitalization, and natural punctuation (?, !, , .) while strictly preserving original meaning and timestamps.';
      }
    })();

    try {
      const compactCues = cuesInput.map((raw) => {
        const c = (raw || {}) as Record<string, unknown>;
        return {
          startTime: typeof c.startTime === 'number' ? Number(c.startTime.toFixed(2)) : 0,
          endTime: typeof c.endTime === 'number' ? Number(c.endTime.toFixed(2)) : 2,
          text: typeof c.text === 'string' ? c.text.trim().slice(0, 240) : '',
          ...(typeof c.speaker === 'string' && c.speaker.trim()
            ? { speaker: c.speaker.trim().slice(0, 24) }
            : {}),
        };
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You are a professional subtitle editor and translator.
${actionPrompt}
Return valid JSON matching the schema with startTime, endTime, text, and optional speaker.`,
        input: JSON.stringify({ cues: compactCues }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AI_SUBTITLE_CUES_SCHEMA,
        },
      });

      const rawJson = (interaction.output_text || '').trim();
      const parsed = JSON.parse(rawJson || '{}') as {
        detectedLanguage?: string;
        cues?: Array<{ startTime?: number; endTime?: number; text?: string; speaker?: string }>;
      };

      const sameCountTranslate =
        action === 'translate' &&
        Array.isArray(parsed.cues) &&
        parsed.cues.length === compactCues.length;

      const enhanced = (Array.isArray(parsed.cues) ? parsed.cues : [])
        .filter((c) => typeof c?.text === 'string' && c.text.trim().length > 0)
        .map((c, idx) => {
          const ref = compactCues[Math.min(idx, compactCues.length - 1)];
          const startTime = sameCountTranslate && ref
            ? ref.startTime
            : typeof c.startTime === 'number' && Number.isFinite(c.startTime)
            ? Math.max(0, Number(c.startTime.toFixed(2)))
            : ref?.startTime ?? 0;
          const endTime = sameCountTranslate && ref
            ? Math.max(startTime + 0.25, ref.endTime)
            : typeof c.endTime === 'number' && Number.isFinite(c.endTime)
            ? Math.max(startTime + 0.25, Number(c.endTime.toFixed(2)))
            : ref?.endTime ?? 2;
          return {
            id: `enh_cue_${Date.now().toString(36)}_${idx}`,
            startTime,
            endTime,
            text: c.text!.trim(),
            speaker:
              (typeof c.speaker === 'string' && c.speaker.trim() ? c.speaker.trim() : undefined) ||
              (sameCountTranslate ? ref?.speaker : undefined),
          };
        });

      res.json({
        action,
        detectedLanguage:
          action === 'translate'
            ? normalizedTargetLang
            : normalizeStudioLangCode(parsed.detectedLanguage || normalizedTargetLang),
        cues: enhanced,
        model: 'gemini-helium',
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Nie udało się przetworzyć napisów przez AI.';
      console.error('[studio/ai-captions-enhance] Gemini error:', message);
      res.status(502).json({
        error: `Błąd usługi AI: ${message}`,
        code: 'AI_UPSTREAM_ERROR',
      });
    }
  });

  return router;
}
