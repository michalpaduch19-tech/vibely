import { AppLanguage } from '../../types/vibe';

export interface AutoCaptionsConfigStatus {
  isConfigured: boolean;
  providerName: string;
  missingEnvVars: string[];
}

const STT_ENDPOINT = (
  (import.meta.env.VITE_AUTO_CAPTIONS_API_URL as string | undefined) || ''
).trim();
const STT_PROVIDER = (
  (import.meta.env.VITE_AUTO_CAPTIONS_PROVIDER as string | undefined) ||
  'Speech-to-Text Transcription API'
).trim();

export function getAutoCaptionsStatus(): AutoCaptionsConfigStatus {
  const missingEnvVars: string[] = [];
  if (!STT_ENDPOINT) {
    missingEnvVars.push('VITE_AUTO_CAPTIONS_API_URL');
  }

  return {
    isConfigured: Boolean(STT_ENDPOINT),
    providerName: STT_PROVIDER,
    missingEnvVars,
  };
}

export async function generateAutoCaptionsFromMedia(params: {
  mediaUrl?: string;
  language: AppLanguage;
}): Promise<{
  status: AutoCaptionsConfigStatus;
  captionsText?: string;
  error?: string;
}> {
  const status = getAutoCaptionsStatus();
  if (!status.isConfigured) {
    return {
      status,
      error: `Missing external STT endpoint (${status.missingEnvVars.join(', ')})`,
    };
  }

  if (!params.mediaUrl) {
    return {
      status,
      error: 'No media source provided for transcription.',
    };
  }

  try {
    const response = await fetch(STT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        mediaUrl: params.mediaUrl,
        language: params.language,
      }),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as { srtOrTaggedText?: string; text?: string };
    const captionsText = (data.srtOrTaggedText || data.text || '').trim();
    return {
      status,
      captionsText: captionsText || undefined,
    };
  } catch (err) {
    return {
      status,
      error: err instanceof Error ? err.message : 'Transcription service unavailable',
    };
  }
}
