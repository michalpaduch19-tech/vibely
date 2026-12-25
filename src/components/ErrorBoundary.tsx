import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { getTranslations } from '../i18n';
import { VibeLogo } from './brand/VibeLogo';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const t = getTranslations();
    return {
      hasError: true,
      errorMessage: error.message || t.errors.errorBoundaryFallback,
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      const t = getTranslations();
      return (
        <div className="min-h-dvh flex flex-col items-center justify-center gap-6 p-6 bg-[var(--vs-bg)] text-[var(--vs-ink)]">
          <VibeLogo variant="lockup" size={36} />
          <Card padding="lg" className="max-w-md w-full text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-lg font-semibold text-[var(--vs-ink)]">
                {t.errors.errorBoundaryTitle}
              </h1>
              <p className="text-sm text-[var(--vs-ink-secondary)] leading-relaxed">
                {this.state.errorMessage}
              </p>
            </div>
            <div className="pt-2 flex justify-center">
              <Button
                onClick={this.handleReset}
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                {t.errors.errorBoundaryRestore}
              </Button>
            </div>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
