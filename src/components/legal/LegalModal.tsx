import React from 'react';
import { ExternalLink, Shield } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export type LegalDocType = 'terms' | 'privacy' | null;

interface LegalModalProps {
  docType: LegalDocType;
  onClose: () => void;
}

export function LegalModal({ docType, onClose }: LegalModalProps) {
  const { t } = useLanguage();
  const { navigateToPath } = useRouter();

  if (!docType) return null;

  const isTerms = docType === 'terms';
  const paragraphs = isTerms ? t.legal.termsParagraphs : t.legal.privacyParagraphs;
  const targetPath = isTerms ? '/terms' : '/privacy';

  return (
    <Modal
      isOpen={Boolean(docType)}
      onClose={onClose}
      title={isTerms ? t.legal.termsTitle : t.legal.privacyTitle}
      description={t.legal.subtitle}
      footer={
        <>
          <Button
            variant="secondary"
            leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
            onClick={() => {
              onClose();
              navigateToPath(targetPath);
            }}
          >
            {t.legal.readFullDocBtn}
          </Button>
          <Button onClick={onClose}>{t.legal.close}</Button>
        </>
      }
    >
      <div className="space-y-4 text-xs sm:text-sm text-[#465473] dark:text-[#9FB0CF] leading-relaxed">
        <div className="flex items-center gap-2 text-xs font-medium text-[#5B37EB] dark:text-[#B8A9FF]">
          <Shield className="w-4 h-4 shrink-0" />
          <span>Vibely · Find your vibe.</span>
        </div>

        <div className="space-y-3">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </div>
    </Modal>
  );
}
