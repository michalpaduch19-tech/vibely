import React from 'react';
import { Lock, MapPin, Sparkles } from 'lucide-react';
import {
  AppLanguage,
  PremiumCustomization,
  UserProfile,
} from '../../types/vibe';
import { getPremiumCopy } from '../../i18n/premiumCopy';
import {
  getPremiumBackgroundMeta,
  getPremiumThemeMeta,
  getResolvedAccentPalette,
} from '../../utils/premium';
import { Avatar } from '../ui/Avatar';

interface PremiumProfilePreviewProps {
  profile: UserProfile | null;
  customization: PremiumCustomization;
  language: AppLanguage;
  locked?: boolean;
}

export function PremiumProfilePreview({
  profile,
  customization,
  language,
  locked = false,
}: PremiumProfilePreviewProps) {
  const copy = getPremiumCopy(language);
  const themeMeta = getPremiumThemeMeta(customization.themeId);
  const bgMeta = getPremiumBackgroundMeta(customization.backgroundId);
  const accent = getResolvedAccentPalette(customization);
  const styleId = customization.profileStyleId;
  const decorationId = customization.decorationId || 'none';
  const displayName = profile?.displayName || 'Twórca Vibely';
  const handle = profile?.handle || 'vibely_creator';
  const hasCustomBgImage = Boolean(
    customization.backgroundId === 'custom' && customization.customBackgroundUrl
  );
  const isLightSurface = Boolean(bgMeta.isLightSurface && !hasCustomBgImage);

  const containerStyleClass =
    styleId === 'monarch-atelier'
      ? 'border-2 shadow-[0_20px_50px_rgba(0,0,0,0.65)]'
      : styleId === 'gilded-showcase'
      ? 'border shadow-[0_14px_38px_rgba(0,0,0,0.55)]'
      : styleId === 'obsidian-editorial'
      ? 'border shadow-lg'
      : 'border';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#D4AF37]">
          {copy.customize.previewLabel}
        </span>
        {locked && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300/90">
            <Lock className="w-3 h-3" />
            <span>{copy.statusExpired}</span>
          </span>
        )}
      </div>

      <div
        className={`relative rounded-2xl overflow-hidden p-4 sm:p-5 transition-all duration-300 ${
          hasCustomBgImage ? 'bg-[#0C0C10]' : bgMeta.surfaceClass || 'bg-[#0C0C10]'
        } ${containerStyleClass}`}
        style={{
          borderColor: accent.borderRgba,
          boxShadow: `0 16px 40px -16px ${accent.glowRgba}`,
          ...(hasCustomBgImage
            ? {
                backgroundImage: `linear-gradient(180deg, rgba(10,10,14,0.56) 0%, rgba(10,10,14,0.82) 100%), url("${customization.customBackgroundUrl}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : {}),
        }}
      >
        {decorationId === 'gold-aura' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-10 w-40 h-40 rounded-full blur-2xl opacity-35"
            style={{ background: accent.primaryHex }}
          />
        )}
        {decorationId === 'corner-filigree' && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 left-2.5 w-4 h-4 border-t-2 border-l-2 rounded-tl-md"
              style={{ borderColor: accent.primaryHex }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 right-2.5 w-4 h-4 border-t-2 border-r-2 rounded-tr-md"
              style={{ borderColor: accent.primaryHex }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2.5 left-2.5 w-4 h-4 border-b-2 border-l-2 rounded-bl-md"
              style={{ borderColor: accent.primaryHex }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2.5 right-2.5 w-4 h-4 border-b-2 border-r-2 rounded-br-md"
              style={{ borderColor: accent.primaryHex }}
            />
          </>
        )}
        {decorationId === 'diamond-shimmer' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 vs-premium-sheen opacity-40"
          />
        )}
        {decorationId === 'crown-ribbon' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${accent.primaryHex} 50%, transparent 100%)`,
            }}
          />
        )}

        {styleId === 'monarch-atelier' && (
          <div
            className="relative z-10 mb-3.5 pb-2 border-b flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em]"
            style={{
              borderColor: accent.borderRgba,
              color: isLightSurface ? '#101010' : accent.readableTextHex,
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" />
              <span>Monarch Atelier</span>
            </span>
            <span>Vibely Gold</span>
          </div>
        )}

        <div className="relative z-10 flex items-center gap-4">
          <Avatar
            name={displayName}
            src={profile?.avatarUrl}
            preset={profile?.avatarPreset}
            premiumFrame={customization.frameId}
            size="lg"
          />

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p
                className={`font-display text-base font-bold truncate ${
                  isLightSurface ? 'text-[#101010]' : 'text-white'
                }`}
              >
                {displayName}
              </p>
            </div>
            <p
              className={`text-xs truncate ${
                isLightSurface ? 'text-slate-600' : 'text-white/65'
              }`}
            >
              @{handle}
            </p>

            <div
              className={`grid grid-cols-3 gap-1.5 pt-1 tabular-nums ${
                styleId === 'gilded-showcase' ? 'mt-1' : ''
              }`}
            >
              {[
                { label: 'Posty', value: profile?.postsCount ?? 24 },
                { label: 'Obs.', value: profile?.followersCount ?? 1280 },
                { label: 'Obserw.', value: profile?.followingCount ?? 190 },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={
                    styleId === 'gilded-showcase'
                      ? isLightSurface
                        ? 'rounded-lg px-2 py-1 bg-white/75 border'
                        : 'rounded-lg px-2 py-1 bg-black/45 border'
                      : styleId === 'obsidian-editorial'
                      ? isLightSurface
                        ? 'rounded-lg px-2 py-1 bg-slate-900/[0.06]'
                        : 'rounded-lg px-2 py-1 bg-white/[0.05]'
                      : ''
                  }
                  style={
                    styleId === 'gilded-showcase'
                      ? { borderColor: accent.borderRgba }
                      : undefined
                  }
                >
                  <p
                    className="text-sm font-bold font-display leading-tight"
                    style={{
                      color:
                        styleId !== 'classic'
                          ? isLightSurface
                            ? '#101010'
                            : accent.readableTextHex
                          : isLightSurface
                          ? '#101010'
                          : '#FFFFFF',
                    }}
                  >
                    {stat.value}
                  </p>
                  <p
                    className={`text-[10px] truncate ${
                      isLightSurface ? 'text-slate-600' : 'text-white/65'
                    }`}
                  >
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {(profile?.bio || profile?.location) && (
          <div
            className={`relative z-10 mt-3 space-y-1 text-xs ${
              isLightSurface ? 'text-slate-800' : 'text-white/85'
            }`}
          >
            {profile?.bio && <p className="line-clamp-2">{profile.bio}</p>}
            {profile?.location && (
              <p
                className={`inline-flex items-center gap-1 text-[11px] ${
                  isLightSurface ? 'text-slate-600' : 'text-white/60'
                }`}
              >
                <MapPin className="w-3 h-3" />
                <span>{profile.location}</span>
              </p>
            )}
          </div>
        )}

        <div className="relative z-10 mt-4 grid grid-cols-2 gap-2">
          <div
            className={`h-8 rounded-xl px-3 flex items-center justify-center text-xs font-bold ${
              customization.accentColorId === 'custom' ? '' : themeMeta.buttonBgClass
            }`}
            style={
              customization.accentColorId === 'custom'
                ? { backgroundColor: accent.primaryHex, color: accent.buttonTextHex }
                : undefined
            }
          >
            Obserwuj
          </div>
          <div
            className={`h-8 rounded-xl px-3 flex items-center justify-center text-xs font-semibold border ${
              isLightSurface
                ? 'bg-white/80 text-[#101010] border-slate-300'
                : `text-white/90 ${themeMeta.surfaceTintClass}`
            }`}
          >
            Wiadomość
          </div>
        </div>
      </div>
    </div>
  );
}
