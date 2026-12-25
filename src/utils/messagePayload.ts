import { DirectMessageKind } from '../types/vibe';

export interface MessageReplyMetadata {
  id: string;
  senderId: string;
  snippet: string;
  kind?: DirectMessageKind;
}

const REPLY_PREFIX = '\u001eVR1:';
const REPLY_SUFFIX = '\u001f';

export function encodeMessagePayload(
  body: string,
  replyTo?: MessageReplyMetadata
): string {
  const cleanBody = body.trim().slice(0, 4000);
  if (!replyTo || !replyTo.id) {
    return cleanBody;
  }
  const safeMeta: MessageReplyMetadata = {
    id: String(replyTo.id).slice(0, 120),
    senderId: String(replyTo.senderId || '').slice(0, 128),
    snippet: String(replyTo.snippet || '').replace(/\s+/g, ' ').trim().slice(0, 160),
    ...(replyTo.kind ? { kind: replyTo.kind } : {}),
  };
  return `${REPLY_PREFIX}${JSON.stringify(safeMeta)}${REPLY_SUFFIX}${cleanBody}`;
}

export function decodeMessagePayload(raw: string): {
  body: string;
  replyTo?: MessageReplyMetadata;
} {
  if (!raw || !raw.startsWith(REPLY_PREFIX)) {
    return { body: raw };
  }
  const endIdx = raw.indexOf(REPLY_SUFFIX, REPLY_PREFIX.length);
  if (endIdx === -1) {
    return { body: raw };
  }
  const jsonPart = raw.slice(REPLY_PREFIX.length, endIdx);
  const bodyPart = raw.slice(endIdx + REPLY_SUFFIX.length);
  try {
    const parsed = JSON.parse(jsonPart) as Partial<MessageReplyMetadata>;
    if (parsed && typeof parsed.id === 'string' && parsed.id) {
      const kind: DirectMessageKind | undefined =
        parsed.kind === 'image' ||
        parsed.kind === 'video' ||
        parsed.kind === 'audio' ||
        parsed.kind === 'text'
          ? parsed.kind
          : undefined;
      return {
        body: bodyPart,
        replyTo: {
          id: parsed.id,
          senderId: typeof parsed.senderId === 'string' ? parsed.senderId : '',
          snippet: typeof parsed.snippet === 'string' ? parsed.snippet : '',
          ...(kind ? { kind } : {}),
        },
      };
    }
  } catch {
    // Fallback to raw text if envelope JSON is malformed
  }
  return { body: raw };
}

export const DELETED_MESSAGE_SENTINEL = '__VIBELY_DELETED_MESSAGE_V1__';

export function isDeletedMessageBody(body?: string | null): boolean {
  return typeof body === 'string' && body.trim() === DELETED_MESSAGE_SENTINEL;
}

