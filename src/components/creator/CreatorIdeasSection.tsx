import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Film,
  Lightbulb,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useToast } from '../../context/ToastContext';
import type { UserProfile } from '../../types/vibe';
import {
  buildDataGroundedIdeas,
  type SavedContentIdea,
  type UnifiedCreatorRow,
} from '../../utils/creatorDashboard';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input, Select } from '../ui/FormControls';

interface CreatorIdeasSectionProps {
  rows: UnifiedCreatorRow[];
  profile: UserProfile | null;
  savedIdeas: SavedContentIdea[];
  onSaveIdeas: (next: SavedContentIdea[]) => void;
}

export function CreatorIdeasSection({
  rows,
  profile,
  savedIdeas,
  onSaveIdeas,
}: CreatorIdeasSectionProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const { navigateToPath } = useRouter();
  const { showToast } = useToast();

  const [topicInput, setTopicInput] = useState('');
  const [formatInput, setFormatInput] = useState<'post' | 'clip' | 'poll' | 'series'>('clip');
  const [aiIdeas, setAiIdeas] = useState<SavedContentIdea[]>([]);
  const [generating, setGenerating] = useState(false);

  const baseIdeas = useMemo(
    () =>
      buildDataGroundedIdeas({
        rows,
        isPl,
        preferredMood: profile?.preferredMood,
      }),
    [isPl, profile?.preferredMood, rows]
  );

  const savedIds = useMemo(() => new Set(savedIdeas.map((i) => i.id)), [savedIdeas]);

  const toggleSaveIdea = (idea: SavedContentIdea) => {
    if (savedIds.has(idea.id)) {
      onSaveIdeas(savedIdeas.filter((i) => i.id !== idea.id));
      showToast({ variant: 'info', title: isPl ? 'Usunięto z zapisanych' : 'Removed from saved' });
    } else {
      onSaveIdeas([{ ...idea, savedAt: new Date().toISOString() }, ...savedIdeas]);
      showToast({ variant: 'success', title: isPl ? 'Zapisano pomysł' : 'Idea saved' });
    }
  };

  const handleAddCustomIdea = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = topicInput.trim();
    if (!clean) return;
    const custom: SavedContentIdea = {
      id: `custom-${Date.now()}`,
      title: clean,
      format: formatInput,
      hook: isPl ? 'Własna notatka twórcy' : 'Custom creator note',
      rationale: isPl ? 'Dodane ręcznie do Twojej listy pomysłów.' : 'Manually added to your ideas list.',
      tags: [],
      source: 'custom',
      savedAt: new Date().toISOString(),
    };
    onSaveIdeas([custom, ...savedIdeas]);
    setTopicInput('');
    showToast({ variant: 'success', title: isPl ? 'Dodano pomysł do zapisanych' : 'Idea added' });
  };

  const handleGenerateAiIdeas = async () => {
    setGenerating(true);
    try {
      const promptTopic =
        topicInput.trim() ||
        rows.find((r) => r.hashtags.length > 0)?.hashtags[0] ||
        profile?.preferredMood ||
        'creator content';

      const res = await fetch('/api/studio/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'ideas',
          topic: promptTopic,
          language,
          format: formatInput,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          suggestions?: Array<{ title?: string; hook?: string; reason?: string }>;
          text?: string;
        };
        if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
          const generated: SavedContentIdea[] = data.suggestions.slice(0, 3).map((s, idx) => ({
            id: `ai-${Date.now()}-${idx}`,
            title: s.title || `${promptTopic} #${idx + 1}`,
            format: formatInput,
            hook: s.hook || '',
            rationale: s.reason || (isPl ? 'Wygenerowano na podstawie tematu.' : 'Generated from your topic.'),
            tags: [promptTopic.replace(/^#/, '').toLowerCase()],
            source: 'ai',
            savedAt: new Date().toISOString(),
          }));
          setAiIdeas(generated);
          showToast({ variant: 'success', title: isPl ? 'Wygenerowano nowe pomysły' : 'Generated new ideas' });
          return;
        }
      }

      // Honest local template fallback (never auto-publishes)
      const fallback: SavedContentIdea[] = isPl
        ? [
            {
              id: `local-${Date.now()}-1`,
              title: `3 szybkie wnioski na temat: ${promptTopic}`,
              format: formatInput,
              hook: `„Większość osób pomija jedną rzecz przy ${promptTopic}...”`,
              rationale: 'Krótka, konkretna struktura pomaga szybciej przyciągnąć uwagę.',
              tags: [promptTopic.replace(/^#/, '').toLowerCase()],
              source: 'data',
              savedAt: new Date().toISOString(),
            },
            {
              id: `local-${Date.now()}-2`,
              title: `Co zmieniłbym dziś w podejściu do ${promptTopic}?`,
              format: 'post',
              hook: 'Porównaj „kiedyś vs dziś” w 3 krótkich punktach.',
              rationale: 'Format kontrastu naturalnie zachęca odbiorców do dzielenia się własnym doświadczeniem.',
              tags: ['doswiadczenie'],
              source: 'data',
              savedAt: new Date().toISOString(),
            },
          ]
        : [
            {
              id: `local-${Date.now()}-1`,
              title: `3 quick takeaways about ${promptTopic}`,
              format: formatInput,
              hook: `"Most people overlook one key detail with ${promptTopic}..."`,
              rationale: 'Short, focused structure helps readers grasp value quickly.',
              tags: [promptTopic.replace(/^#/, '').toLowerCase()],
              source: 'data',
              savedAt: new Date().toISOString(),
            },
            {
              id: `local-${Date.now()}-2`,
              title: `What I would do differently with ${promptTopic}`,
              format: 'post',
              hook: 'Compare "then vs now" in 3 concise bullet points.',
              rationale: 'Contrast formats naturally invite readers to share their perspective.',
              tags: ['lessons'],
              source: 'data',
              savedAt: new Date().toISOString(),
            },
          ];
      setAiIdeas(fallback);
      showToast({
        variant: 'info',
        title: isPl ? 'Przygotowano szkice tematów' : 'Prepared topic prompts',
      });
    } catch {
      showToast({
        variant: 'error',
        title: isPl ? 'Nie udało się wygenerować pomysłów' : 'Could not generate ideas',
      });
    } finally {
      setGenerating(false);
    }
  };

  const formatLabel = (f: SavedContentIdea['format']) => {
    switch (f) {
      case 'clip':
        return isPl ? 'Rolka' : 'Reel';
      case 'poll':
        return isPl ? 'Ankieta' : 'Poll';
      case 'series':
        return isPl ? 'Seria' : 'Series';
      default:
        return 'Post';
    }
  };

  const renderIdeaCard = (idea: SavedContentIdea, isSavedList = false) => {
    const saved = savedIds.has(idea.id);
    return (
      <div
        key={idea.id}
        className="rounded-2xl border border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/50 p-4 flex flex-col justify-between gap-3"
      >
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--vs-accent-ink)]">
              {formatLabel(idea.format)}
            </span>
            <button
              type="button"
              onClick={() => toggleSaveIdea(idea)}
              aria-label={saved ? (isPl ? 'Usuń z zapisanych' : 'Unsave') : (isPl ? 'Zapisz pomysł' : 'Save idea')}
              className="text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] cursor-pointer"
            >
              {isSavedList ? (
                <Trash2 className="w-4 h-4 text-rose-400" />
              ) : saved ? (
                <BookmarkCheck className="w-4 h-4 text-[#6EE7B7]" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
            </button>
          </div>
          <h4 className="text-sm font-semibold text-[var(--vs-ink)] leading-snug">
            {idea.title}
          </h4>
          {idea.hook && (
            <p className="text-xs text-[var(--vs-ink-secondary)] leading-relaxed">
              {idea.hook}
            </p>
          )}
          <p className="text-[11px] text-[var(--vs-ink-muted)] leading-relaxed">
            {idea.rationale}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--vs-border)]">
          <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--vs-ink-muted)]">
            {idea.tags.slice(0, 2).map((tag) => (
              <span key={tag}>#{tag}</span>
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={idea.format === 'clip' ? <Film className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            onClick={() => navigateToPath(idea.format === 'clip' ? '/clips/studio' : '/create')}
          >
            {idea.format === 'clip' ? 'Studio' : isPl ? 'Utwórz' : 'Create'}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <Card padding="lg" className="space-y-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold text-[var(--vs-ink)] flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-400" />
            <span>{isPl ? 'Generator i notatnik pomysłów' : 'Idea generator & notebook'}</span>
          </h2>
          <p className="text-xs text-[var(--vs-ink-muted)]">
            {isPl
              ? 'Twórz propozycje tematów bez automatycznego publikowania — każdą treść zatwierdzasz ręcznie.'
              : 'Generate topic prompts without auto-publishing — you always review and publish manually.'}
          </p>
        </div>

        <form onSubmit={handleAddCustomIdea} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <Input
              id="creator-idea-topic"
              label={isPl ? 'Temat lub słowo kluczowe' : 'Topic or keyword'}
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder={isPl ? 'Np. minimalistyczne biurko, montaż filmów...' : 'e.g. desk setup, mobile editing...'}
            />
          </div>
          <div className="md:col-span-3">
            <Select
              id="creator-idea-format"
              label={isPl ? 'Format' : 'Format'}
              value={formatInput}
              onChange={(e) => setFormatInput(e.target.value as SavedContentIdea['format'])}
              options={[
                { value: 'clip', label: isPl ? 'Rolka' : 'Reel' },
                { value: 'post', label: 'Post' },
                { value: 'poll', label: isPl ? 'Ankieta' : 'Poll' },
                { value: 'series', label: isPl ? 'Seria' : 'Series' },
              ]}
            />
          </div>
          <div className="md:col-span-3 flex items-center gap-2">
            <Button type="submit" variant="secondary" className="flex-1">
              {isPl ? 'Zapisz' : 'Save'}
            </Button>
            <Button
              type="button"
              isLoading={generating}
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => void handleGenerateAiIdeas()}
              className="flex-1"
            >
              {isPl ? 'Inspiruj' : 'Inspire'}
            </Button>
          </div>
        </form>
      </Card>

      {aiIdeas.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--vs-ink)]">
            {isPl ? 'Wygenerowane propozycje' : 'Generated proposals'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {aiIdeas.map((idea) => renderIdeaCard(idea))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-[var(--vs-ink)]">
          {isPl ? 'Propozycje oparte na Twoich treściach' : 'Ideas based on your content'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {baseIdeas.map((idea) => renderIdeaCard(idea))}
        </div>
      </div>

      <Card padding="lg" className="space-y-3">
        <h3 className="font-display text-sm font-semibold text-[var(--vs-ink)]">
          {isPl ? 'Zapisane pomysły' : 'Saved ideas'} ({savedIdeas.length})
        </h3>
        {savedIdeas.length === 0 ? (
          <p className="text-xs text-[var(--vs-ink-muted)]">
            {isPl
              ? 'Zapisz interesujące tematy ikoną zakładki, aby mieć je zawsze pod ręką.'
              : 'Bookmark any idea to keep it here for future posts.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedIdeas.map((idea) => renderIdeaCard(idea, true))}
          </div>
        )}
      </Card>
    </div>
  );
}
