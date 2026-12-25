import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Copyright,
  Database,
  FileText,
  Globe,
  Info,
  Scale,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  getInfoDocument,
  INFO_DOC_IDS,
  INFO_DOC_PATHS,
  InfoDocId,
} from '../../data/infoPagesContent';
import {
  AppLanguage,
  LANGUAGE_NATIVE_LABELS,
  SUPPORTED_LANGUAGES,
} from '../../types/vibe';
import { VibeLogo } from '../brand/VibeLogo';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Select } from '../ui/FormControls';
import { scrollElementIntoView } from '../../utils/scroll';

interface InfoCenterPageProps {
  docId: InfoDocId;
  publicStandalone?: boolean;
}

const DOC_ICONS: Record<InfoDocId, React.ReactNode> = {
  privacy: <Shield className="w-4 h-4 shrink-0" />,
  terms: <Scale className="w-4 h-4 shrink-0" />,
  guidelines: <BookOpen className="w-4 h-4 shrink-0" />,
  about: <Info className="w-4 h-4 shrink-0" />,
  safety: <ShieldCheck className="w-4 h-4 shrink-0" />,
  'data-policy': <Database className="w-4 h-4 shrink-0" />,
  copyright: <Copyright className="w-4 h-4 shrink-0" />,
};

export function InfoCenterPage({
  docId,
  publicStandalone = false,
}: InfoCenterPageProps) {
  const { language, setLanguage, t } = useLanguage();
  const { navigateToPath } = useRouter();
  const { firebaseUser, needsOnboarding } = useWorkspace();

  const isAuthenticatedWorkspace = Boolean(firebaseUser && !needsOnboarding);
  const currentDoc = useMemo(
    () => getInfoDocument(docId, language),
    [docId, language]
  );

  const currentIndex = INFO_DOC_IDS.indexOf(docId);
  const prevDocId = currentIndex > 0 ? INFO_DOC_IDS[currentIndex - 1] : null;
  const nextDocId =
    currentIndex < INFO_DOC_IDS.length - 1 ? INFO_DOC_IDS[currentIndex + 1] : null;

  const handleSelectDoc = (nextId: InfoDocId) => {
    navigateToPath(INFO_DOC_PATHS[nextId]);
  };

  const handleJumpToSection = (sectionId: string) => {
    const el = document.getElementById(`vs-info-sec-${sectionId}`);
    scrollElementIntoView(el, 'start');
  };

  const bodyContent = (
    <div className="space-y-6">
      {/* Header & Language Utility Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[var(--vs-border)]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-[#687696] dark:text-[#8E9EBE]">
            Vibely · {t.infoCenter.hubTitle} · {t.infoCenter.draftBadge}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0C1224] dark:text-[#F1F5FB] text-balance">
            {currentDoc.title}
          </h1>
          <p className="text-sm text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
            {currentDoc.lead}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="min-w-[160px]">
            <Select
              id="info-center-language-select"
              label=""
              ariaLabel={t.infoCenter.languageToggleLabel}
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="!min-h-[38px] !py-1.5 !text-xs"
              options={SUPPORTED_LANGUAGES.map((code) => ({
                value: code,
                label: LANGUAGE_NATIVE_LABELS[code],
              }))}
            />
          </div>
          {isAuthenticatedWorkspace && (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => navigateToPath('/')}
            >
              {t.infoCenter.backToAppBtn}
            </Button>
          )}
        </div>
      </div>

      {/* Mobile Document Selector */}
      <div className="lg:hidden grid grid-cols-2 sm:grid-cols-4 gap-2">
        {INFO_DOC_IDS.map((id) => {
          const active = id === docId;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectDoc(id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-medium text-left flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--vs-accent)] text-white border-transparent shadow-xs'
                  : 'bg-[#FFFFFF] dark:bg-[#0E1424] text-[#465473] dark:text-[#9FB0CF] border-[var(--vs-border)] hover:text-[#0C1224] dark:hover:text-[#F1F5FB]'
              }`}
            >
              {DOC_ICONS[id]}
              <span className="truncate">{t.infoCenter.docTitles[id]}</span>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Editorial Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation & Table of Contents Rail */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-20 space-y-4">
          <Card padding="md" className="space-y-2">
            <p className="px-2 pb-1 text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
              {t.infoCenter.documentsListTitle}
            </p>
            <nav aria-label={t.infoCenter.documentsListTitle} className="space-y-1">
              {INFO_DOC_IDS.map((id) => {
                const active = id === docId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectDoc(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--vs-accent)] text-white shadow-xs'
                        : 'text-[#465473] dark:text-[#9FB0CF] hover:bg-[#EEF2FA] dark:hover:bg-[#151D33] hover:text-[#0C1224] dark:hover:text-[#F1F5FB]'
                    }`}
                  >
                    {DOC_ICONS[id]}
                    <span className="truncate">{t.infoCenter.docTitles[id]}</span>
                  </button>
                );
              })}
            </nav>
          </Card>

          <Card padding="md" className="space-y-2">
            <p className="px-1 text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
              {t.infoCenter.tocTitle}
            </p>
            <ul className="space-y-1">
              {currentDoc.sections.map((section) => (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => handleJumpToSection(section.id)}
                    className="w-full text-left px-2 py-1.5 rounded-lg text-xs text-[#465473] dark:text-[#9FB0CF] hover:bg-[#EEF2FA] dark:hover:bg-[#151D33] hover:text-[#0C1224] dark:hover:text-[#F1F5FB] transition-colors cursor-pointer line-clamp-2"
                  >
                    {section.title}
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card padding="md" className="space-y-2.5">
            <p className="text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
              {t.infoCenter.relatedLinksTitle}
            </p>
            {isAuthenticatedWorkspace ? (
              <div className="space-y-2">
                <Button
                  size="sm"
                  variant="secondary"
                  fullWidth
                  leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                  onClick={() => navigateToPath('/safety')}
                >
                  {t.infoCenter.openSafetyCenterBtn}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  fullWidth
                  onClick={() => navigateToPath('/settings#vs-settings-privacy')}
                >
                  {t.infoCenter.openSettingsLegalBtn}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  fullWidth
                  onClick={() => navigateToPath('/settings#vs-settings-data')}
                >
                  {t.infoCenter.openSettingsDataBtn}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  fullWidth
                  onClick={() => navigateToPath('/settings#vs-settings-danger')}
                >
                  {t.infoCenter.openSettingsDeleteBtn}
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Button
                  size="sm"
                  variant="primary"
                  fullWidth
                  onClick={() => navigateToPath('/')}
                >
                  {t.infoCenter.signInBtn}
                </Button>
              </div>
            )}
          </Card>
        </aside>

        {/* Right Main Document Reader */}
        <article className="lg:col-span-8 xl:col-span-9 space-y-6">
          {/* Legal Review Draft Banner */}
          <Card padding="md" className="bg-[#EEF2FA]/70 dark:bg-[#101627] space-y-2">
            <div className="flex items-start gap-3">
              <FileText className="w-4 h-4 text-[var(--vs-accent-ink)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                  {t.infoCenter.draftNoticeTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
                  {t.infoCenter.draftNoticeBody}
                </p>
                <p className="text-xs text-[#687696] dark:text-[#8E9EBE] pt-0.5">
                  {currentDoc.reviewScope}
                </p>
              </div>
            </div>
          </Card>

          {/* Interactive Safety Center Shortcut Banner when viewing Safety doc */}
          {docId === 'safety' && isAuthenticatedWorkspace && (
            <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[var(--vs-accent-ink)] shrink-0" />
                <p className="text-xs sm:text-sm font-medium text-[#0C1224] dark:text-[#F1F5FB]">
                  {t.safety.pageSubtitle}
                </p>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => navigateToPath('/safety')}
              >
                {t.infoCenter.openSafetyCenterBtn}
              </Button>
            </Card>
          )}

          {/* Document Sections */}
          <Card padding="lg" className="space-y-8">
            <div className="pb-4 border-b border-[var(--vs-border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[#687696] dark:text-[#8E9EBE]">
              <span>{currentDoc.kicker}</span>
              <span>{t.infoCenter.draftBadge}</span>
            </div>

            <div className="space-y-10 max-w-[70ch]">
              {currentDoc.sections.map((section, idx) => (
                <section
                  key={section.id}
                  id={`vs-info-sec-${section.id}`}
                  className={`scroll-mt-24 space-y-4 ${
                    idx > 0 ? 'pt-8 border-t border-[var(--vs-border)]' : ''
                  }`}
                >
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                    {section.title}
                  </h2>

                  <div className="space-y-3 text-sm sm:text-[15px] text-[#28334E] dark:text-[#D3DCF0] leading-[1.7]">
                    {section.paragraphs.map((paragraph, pIdx) => (
                      <p key={pIdx}>{paragraph}</p>
                    ))}
                  </div>

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="space-y-2.5 text-sm text-[#465473] dark:text-[#B6C3DE] leading-relaxed pl-4 list-disc">
                      {section.bullets.map((item, bIdx) => (
                        <li key={bIdx}>{item}</li>
                      ))}
                    </ul>
                  )}

                  {section.facts && section.facts.length > 0 && (
                    <dl className="divide-y divide-[var(--vs-border)] rounded-xl border border-[var(--vs-border)] bg-[#F6F8FC] dark:bg-[#0B101E] overflow-hidden">
                      {section.facts.map((fact) => (
                        <div
                          key={fact.label}
                          className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4 text-xs sm:text-sm"
                        >
                          <dt className="sm:col-span-4 font-semibold text-[#0C1224] dark:text-[#F1F5FB]">
                            {fact.label}
                          </dt>
                          <dd className="sm:col-span-8 text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
                            {fact.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {section.callout && (
                    <div
                      className={`p-4 rounded-xl border space-y-1.5 ${
                        section.callout.tone === 'caution'
                          ? 'bg-amber-50/75 dark:bg-amber-950/30 border-amber-500/30'
                          : 'bg-[#F6F8FC] dark:bg-[#0B101E] border-[var(--vs-border)]'
                      }`}
                    >
                      <p className="text-xs sm:text-sm font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        {section.callout.title}
                      </p>
                      <p className="text-xs sm:text-sm text-[#465473] dark:text-[#C5D1EA] leading-relaxed">
                        {section.callout.body}
                      </p>
                    </div>
                  )}
                </section>
              ))}
            </div>
          </Card>

          {/* All 7 Documents Quick Index */}
          <Card padding="md" className="space-y-3">
            <h3 className="text-xs font-semibold text-[#687696] dark:text-[#8E9EBE]">
              {t.infoCenter.documentsListTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {INFO_DOC_IDS.map((id) => {
                const active = id === docId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectDoc(id)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                      active
                        ? 'bg-[var(--vs-accent-soft)] border-[var(--vs-accent)]'
                        : 'bg-[#F6F8FC] dark:bg-[#0B101E] border-[var(--vs-border)] hover:border-[var(--vs-border-strong)]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#0C1224] dark:text-[#F1F5FB] flex items-center gap-2">
                      {DOC_ICONS[id]}
                      <span>{t.infoCenter.docTitles[id]}</span>
                    </p>
                    <p className="text-xs text-[#687696] dark:text-[#8E9EBE] line-clamp-2">
                      {t.infoCenter.docShortDescriptions[id]}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Sequential Document Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {prevDocId ? (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                onClick={() => handleSelectDoc(prevDocId)}
              >
                {t.infoCenter.docTitles[prevDocId]}
              </Button>
            ) : (
              <span />
            )}
            {nextDocId && (
              <Button
                variant="secondary"
                size="sm"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                onClick={() => handleSelectDoc(nextDocId)}
              >
                {t.infoCenter.docTitles[nextDocId]}
              </Button>
            )}
          </div>
        </article>
      </div>
    </div>
  );

  if (!publicStandalone) {
    return bodyContent;
  }

  // Public standalone shell for unauthenticated visitors reaching /privacy, /terms, etc.
  return (
    <div className="min-h-dvh flex flex-col bg-[#F6F8FC] dark:bg-[#080C17] text-[#0C1224] dark:text-[#F1F5FB]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 w-full border-b border-[#DCE3F0]/80 dark:border-[rgba(184,169,255,0.12)] bg-[#F6F8FC]/88 dark:bg-[#080C17]/88 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigateToPath('/')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF] rounded-xl"
          >
            <VibeLogo variant="app-icon" size={30} />
            <span className="font-display text-lg font-bold tracking-tight text-[#0C1224] dark:text-[#F1F5FB] whitespace-nowrap shrink-0">
              Vibely
            </span>
          </button>

          <nav
            aria-label={t.infoCenter.documentsListTitle}
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#465473] dark:text-[#9FB0CF]"
          >
            <button
              type="button"
              onClick={() => handleSelectDoc('privacy')}
              className={`hover:text-[#0C1224] dark:hover:text-[#F1F5FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                docId === 'privacy' ? 'text-[#0C1224] dark:text-[#F1F5FB] font-semibold' : ''
              }`}
            >
              {t.infoCenter.docTitles.privacy}
            </button>
            <button
              type="button"
              onClick={() => handleSelectDoc('terms')}
              className={`hover:text-[#0C1224] dark:hover:text-[#F1F5FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                docId === 'terms' ? 'text-[#0C1224] dark:text-[#F1F5FB] font-semibold' : ''
              }`}
            >
              {t.infoCenter.docTitles.terms}
            </button>
            <button
              type="button"
              onClick={() => handleSelectDoc('guidelines')}
              className={`hover:text-[#0C1224] dark:hover:text-[#F1F5FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                docId === 'guidelines' ? 'text-[#0C1224] dark:text-[#F1F5FB] font-semibold' : ''
              }`}
            >
              {t.infoCenter.docTitles.guidelines}
            </button>
            <button
              type="button"
              onClick={() => handleSelectDoc('safety')}
              className={`hover:text-[#0C1224] dark:hover:text-[#F1F5FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                docId === 'safety' ? 'text-[#0C1224] dark:text-[#F1F5FB] font-semibold' : ''
              }`}
            >
              {t.infoCenter.docTitles.safety}
            </button>
          </nav>

          <div className="shrink-0">
            <Button size="sm" onClick={() => navigateToPath('/')}>
              {t.infoCenter.backToWelcomeBtn}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs text-[#687696] dark:text-[#8E9EBE]">
            <Globe className="w-3.5 h-3.5 text-[var(--vs-accent-ink)]" />
            <span>{t.infoCenter.hubSubtitle}</span>
          </div>
        </div>

        {bodyContent}
      </main>

      <footer className="border-t border-[var(--vs-border)] py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#687696] dark:text-[#8E9EBE]">
          <span>Vibely · {t.infoCenter.draftBadge}</span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {INFO_DOC_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectDoc(id)}
                className="hover:text-[#0C1224] dark:hover:text-[#F1F5FB] cursor-pointer"
              >
                {t.infoCenter.docTitles[id]}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
