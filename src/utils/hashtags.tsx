import React from 'react';

export const INLINE_HASHTAG_SPLIT_REGEX = /(#[\p{L}\p{N}_]{1,30})/gu;
const SINGLE_HASHTAG_REGEX = /^#[\p{L}\p{N}_]{1,30}$/u;

export function normalizeHashtag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_]/gu, '')
    .slice(0, 30);
}

export function extractInlineHashtags(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/#[\p{L}\p{N}_]{1,30}/gu) ?? [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of matches) {
    const clean = normalizeHashtag(raw);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
    if (result.length >= 12) break;
  }
  return result;
}

export function renderTextWithHashtags(
  text: string,
  onTagClick: (cleanTag: string) => void,
  buttonClassName?: string
): React.ReactNode {
  if (!text) return null;
  const parts = text.split(INLINE_HASHTAG_SPLIT_REGEX);
  return parts.map((part, idx) => {
    if (SINGLE_HASHTAG_REGEX.test(part)) {
      const cleanTag = normalizeHashtag(part);
      if (!cleanTag) return <React.Fragment key={idx}>{part}</React.Fragment>;
      return (
        <button
          key={`${idx}-${cleanTag}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTagClick(cleanTag);
          }}
          className={
            buttonClassName ??
            'inline font-medium text-[var(--vs-accent-light)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vs-accent)] rounded-sm'
          }
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}
