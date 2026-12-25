import React from 'react';
import { Home } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { VibeLogo } from '../components/brand/VibeLogo';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

export function NotFoundPage() {
  const { currentPath, navigate } = useRouter();
  const { t } = useLanguage();

  return (
    <Card padding="lg" className="text-center max-w-lg mx-auto my-8 space-y-5">
      <div className="flex justify-center">
        <VibeLogo variant="glyph" size={36} className="text-[var(--vs-accent-ink)]" />
      </div>
      <div className="space-y-2">
        <p className="font-mono-tabular text-xs font-medium text-[var(--vs-accent-ink)]">
          404 · {currentPath}
        </p>
        <h2 className="font-display text-2xl font-bold text-[var(--vs-ink)] text-balance">
          {t.notFound.title}
        </h2>
        <p className="text-sm text-[var(--vs-ink-secondary)] leading-relaxed">
          {t.notFound.description}
        </p>
      </div>
      <div className="pt-1 flex flex-wrap justify-center gap-3">
        <Button
          leftIcon={<Home className="w-4 h-4" />}
          onClick={() => navigate('home')}
        >
          {t.notFound.backHome}
        </Button>
      </div>
    </Card>
  );
}
