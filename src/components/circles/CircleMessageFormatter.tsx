import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Link2 } from 'lucide-react';

interface CircleMessageFormatterProps {
  text: string;
  isPl?: boolean;
  knownRoleNames?: string[];
  className?: string;
}

type BlockNode =
  | { type: 'code'; lang: string; content: string }
  | { type: 'text'; content: string };

const BUILTIN_ROLE_MENTIONS = new Set(['everyone', 'wszyscy', 'admin', 'moderator', 'mod']);

function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function parseBlocks(text: string): BlockNode[] {
  const blocks: BlockNode[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }
    blocks.push({
      type: 'code',
      lang: match[1] || '',
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    blocks.push({ type: 'text', content: text.slice(lastIndex) });
  }
  return blocks;
}

function CodeBlock({ lang, content, isPl }: { lang: string; content: string; isPl: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(content).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className="my-1.5 overflow-hidden rounded-xl border border-[var(--vc-border)] bg-[#0B0D14] text-[#F8FAFC]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px]">
        <span className="font-mono uppercase tracking-wider text-[#9CA3AF]">
          {lang || (isPl ? 'kod' : 'code')}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[#CBD5E1] transition hover:bg-white/10 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3 text-[#34D399]" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? (isPl ? 'Skopiowano' : 'Copied') : isPl ? 'Kopiuj' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2.5 text-[12px] leading-relaxed font-mono">
        <code>{content}</code>
      </pre>
    </div>
  );
}

function renderInline(
  input: string,
  knownRolesLower: Set<string>,
  keyPrefix: string
): React.ReactNode[] {
  const tokenRegex =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\*[^*\n]+\*|https?:\/\/[^\s<>()]+|@[a-zA-Z0-9._-]{2,32})/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let part = 0;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(input.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${part++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded-md border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--vc-violet)] dark:text-[#C4B5FD]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--vc-text)]">
          {renderInline(token.slice(2, -2), knownRolesLower, key)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={key} className="line-through opacity-75">
          {token.slice(2, -2)}
        </del>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      const cleaned = token.replace(/[.,!?;:]+$/, '');
      const trailing = token.slice(cleaned.length);
      nodes.push(
        <a
          key={key}
          href={cleaned}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[#648BFF]/60 underline-offset-2 text-[#4C74F5] dark:text-[#7DA2FF] hover:text-[#8B5CF6] break-all"
        >
          {cleaned}
        </a>
      );
      if (trailing) nodes.push(trailing);
    } else if (token.startsWith('@')) {
      const name = token.slice(1).toLowerCase();
      const isRole = BUILTIN_ROLE_MENTIONS.has(name) || knownRolesLower.has(name);
      nodes.push(
        <span
          key={key}
          className={`inline-flex items-center rounded-md px-1 py-0.2 font-medium ${
            isRole
              ? 'bg-[#8B5CF6]/18 text-[#7C3AED] dark:text-[#C4B5FD]'
              : 'bg-[#648BFF]/15 text-[#3B63EB] dark:text-[#93B4FF]'
          }`}
        >
          {token}
        </span>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    nodes.push(input.slice(lastIndex));
  }
  return nodes;
}

export const CircleMessageFormatter: React.FC<CircleMessageFormatterProps> = ({
  text,
  isPl = true,
  knownRoleNames = [],
  className = '',
}) => {
  const { blocks, links, knownRolesLower } = useMemo(() => {
    const parsedBlocks = parseBlocks(text || '');
    const foundLinks: string[] = [];
    const seen = new Set<string>();
    const urlRegex = /https?:\/\/[^\s<>()]+/g;

    for (const block of parsedBlocks) {
      if (block.type !== 'text') continue;
      const matches = block.content.match(urlRegex) || [];
      for (const raw of matches) {
        const cleaned = raw.replace(/[.,!?;:]+$/, '');
        if (!seen.has(cleaned) && foundLinks.length < 3) {
          seen.add(cleaned);
          foundLinks.push(cleaned);
        }
      }
    }

    const roleSet = new Set(knownRoleNames.map((r) => r.trim().toLowerCase()).filter(Boolean));
    return { blocks: parsedBlocks, links: foundLinks, knownRolesLower: roleSet };
  }, [text, knownRoleNames]);

  if (!text) return null;

  return (
    <div className={`space-y-1 text-[13.5px] leading-relaxed text-[var(--vc-text)] break-words ${className}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return <CodeBlock key={idx} lang={block.lang} content={block.content} isPl={isPl} />;
        }
        return (
          <div key={idx} className="whitespace-pre-wrap">
            {renderInline(block.content, knownRolesLower, `b${idx}`)}
          </div>
        );
      })}

      {links.length > 0 && (
        <div className="mt-1.5 flex flex-col gap-1.5">
          {links.map((url) => {
            const host = extractHostname(url);
            return (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-2.5 rounded-xl border border-[var(--vc-border)] bg-[var(--vc-surface-secondary)]/70 px-3 py-2 transition hover:border-[var(--vc-violet)]/50 hover:bg-[var(--vs-surface-hover)]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#648BFF]/12 text-[#648BFF]">
                  <Link2 className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-[var(--vc-text)]">{host}</p>
                  <p className="truncate text-[11px] text-[var(--vc-text-secondary)]">{url}</p>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--vc-text-secondary)] transition group-hover:text-[var(--vc-violet)]" />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
};

export function extractMentionsAndRoles(
  text: string,
  members: Array<{ handle: string }>,
  customRoleNames: string[] = []
): { mentions: string[]; roleMentions: string[] } {
  const handles = new Set<string>();
  const roles = new Set<string>();
  const customLower = new Set(customRoleNames.map((r) => r.trim().toLowerCase()).filter(Boolean));
  const memberHandlesLower = new Map<string, string>();
  for (const m of members) {
    if (m.handle) memberHandlesLower.set(m.handle.toLowerCase(), m.handle);
  }

  const matches = text.match(/@([a-zA-Z0-9._-]{2,32})/g) || [];
  for (const raw of matches) {
    const token = raw.slice(1).toLowerCase();
    if (BUILTIN_ROLE_MENTIONS.has(token) || customLower.has(token)) {
      roles.add(token);
      continue;
    }
    const exact = memberHandlesLower.get(token);
    if (exact) {
      handles.add(exact);
    }
  }
  return {
    mentions: Array.from(handles),
    roleMentions: Array.from(roles),
  };
}
