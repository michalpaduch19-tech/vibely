import React, { useEffect, useState } from 'react';
import { CollectionCoverVariant } from '../../types/vibe';

export const COLLECTION_COVER_VARIANTS: CollectionCoverVariant[] = [
  'aurora-violet',
  'mint-tide',
  'cosmic-indigo',
  'sunset-lavender',
  'midnight-slate',
];

export const COLLECTION_COVER_STYLES: Record<CollectionCoverVariant, string> = {
  'aurora-violet':
    'bg-gradient-to-br from-[#5B37EB] via-[#7C5CFC] to-[#8CC8FF]',
  'mint-tide':
    'bg-gradient-to-br from-[#0F766E] via-[#34D399] to-[#8CC8FF]',
  'cosmic-indigo':
    'bg-gradient-to-br from-[#1E1B4B] via-[#4C2CE0] to-[#B8A9FF]',
  'sunset-lavender':
    'bg-gradient-to-br from-[#BE185D] via-[#8B5CF6] to-[#FBBF24]',
  'midnight-slate':
    'bg-gradient-to-br from-[#0B101E] via-[#28334E] to-[#5B37EB]',
};

interface CollectionCoverProps {
  coverVariant?: CollectionCoverVariant;
  coverUrl?: string;
  alt: string;
  className?: string;
  children?: React.ReactNode;
}

export function CollectionCover({
  coverVariant = 'aurora-violet',
  coverUrl,
  alt,
  className = 'h-32',
  children,
}: CollectionCoverProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [coverUrl]);

  const variantClass =
    COLLECTION_COVER_STYLES[coverVariant] ?? COLLECTION_COVER_STYLES['aurora-violet'];
  const showImage = Boolean(coverUrl && !imgError);

  return (
    <div className={`relative overflow-hidden ${variantClass} ${className}`}>
      {showImage ? (
        <img
          src={coverUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/15 blur-xl" />
          <div className="absolute -bottom-10 -left-8 w-32 h-32 rounded-full bg-black/20 blur-xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.2),transparent_60%)]" />
        </div>
      )}

      {/* Contrast scrim for legible overlays */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#080C17]/80 via-[#080C17]/25 to-[#080C17]/20"
      />

      {children && <div className="relative z-10 h-full">{children}</div>}
    </div>
  );
}
