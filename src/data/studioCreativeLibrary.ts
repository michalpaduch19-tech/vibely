import {
  StudioTextAnimation,
  StudioTextFontStyle,
  StudioTransitionType,
  VibeItem,
} from '../types/vibe';
import { StudioEffectId, StudioFrameId } from '../utils/studioPreferences';
import { PREMIUM_EFFECT_IDS } from './studioSubscription';

export type CreativeLibraryCategoryId =
  | 'effects'
  | 'filters'
  | 'transitions'
  | 'stickers'
  | 'animations'
  | 'fonts'
  | 'backgrounds'
  | 'frames'
  | 'music'
  | 'templates';

export interface StudioEffectSpec {
  id: Exclude<StudioEffectId, 'none'>;
  labelPl: string;
  labelEn: string;
  descPl: string;
  descEn: string;
  gradient: string;
  paramALabelPl: string;
  paramALabelEn: string;
  paramBLabelPl: string;
  paramBLabelEn: string;
  isPremium: boolean;
}

export const STUDIO_EFFECT_SPECS: StudioEffectSpec[] = [
  {
    id: 'cinematic',
    labelPl: 'Cinematic',
    labelEn: 'Cinematic',
    descPl: 'Kinowy kontrast, stonowane kolory i głęboki klimat.',
    descEn: 'Film-like contrast, restrained tones, and cinema depth.',
    gradient: 'from-cyan-700/80 via-slate-900 to-amber-600/50',
    paramALabelPl: 'Kontrast kinowy',
    paramALabelEn: 'Cinema contrast',
    paramBLabelPl: 'Stonowanie',
    paramBLabelEn: 'Desaturation',
    isPremium: PREMIUM_EFFECT_IDS.has('cinematic'),
  },
  {
    id: 'retro',
    labelPl: 'Retro',
    labelEn: 'Retro',
    descPl: 'Ciepłe tony analogowe z delikatną sepią.',
    descEn: 'Warm analog cast with subtle sepia character.',
    gradient: 'from-amber-500/80 to-stone-700/80',
    paramALabelPl: 'Sepia',
    paramALabelEn: 'Sepia',
    paramBLabelPl: 'Przesunięcie tonu',
    paramBLabelEn: 'Tone shift',
    isPremium: PREMIUM_EFFECT_IDS.has('retro'),
  },
  {
    id: 'vintage',
    labelPl: 'Vintage',
    labelEn: 'Vintage',
    descPl: 'Klasyczny wygląd starego filmu 35 mm z wyblaknięciem.',
    descEn: 'Classic 35mm film aesthetic with gentle fade.',
    gradient: 'from-yellow-700/75 to-stone-900',
    paramALabelPl: 'Patyna',
    paramALabelEn: 'Patina',
    paramBLabelPl: 'Wyblaknięcie',
    paramBLabelEn: 'Fade',
    isPremium: PREMIUM_EFFECT_IDS.has('vintage'),
  },
  {
    id: 'beauty',
    labelPl: 'Beauty',
    labelEn: 'Beauty',
    descPl: 'Miękkie rozświetlenie i wygładzony kontrast portretowy.',
    descEn: 'Soft skin illumination with gentle portrait contrast.',
    gradient: 'from-rose-300/70 to-amber-100/50',
    paramALabelPl: 'Rozświetlenie',
    paramALabelEn: 'Glow lift',
    paramBLabelPl: 'Miękkość',
    paramBLabelEn: 'Softness',
    isPremium: PREMIUM_EFFECT_IDS.has('beauty'),
  },
  {
    id: 'glow',
    labelPl: 'Glow',
    labelEn: 'Glow',
    descPl: 'Subtelna poświata podkreślająca najjaśniejsze obszary.',
    descEn: 'Subtle bloom lifting bright highlights.',
    gradient: 'from-violet-400/80 to-white/40',
    paramALabelPl: 'Blask',
    paramALabelEn: 'Bloom',
    paramBLabelPl: 'Nasycenie',
    paramBLabelEn: 'Vibrance',
    isPremium: PREMIUM_EFFECT_IDS.has('glow'),
  },
  {
    id: 'blur',
    labelPl: 'Blur',
    labelEn: 'Blur',
    descPl: 'Płynne rozmycie obrazu idealne pod napisy i tła.',
    descEn: 'Smooth blur great for backgrounds and caption intros.',
    gradient: 'from-slate-400/60 to-indigo-900/80',
    paramALabelPl: 'Siła rozmycia',
    paramALabelEn: 'Blur radius',
    paramBLabelPl: 'Winieta',
    paramBLabelEn: 'Soft edge',
    isPremium: PREMIUM_EFFECT_IDS.has('blur'),
  },
  {
    id: 'glitch',
    labelPl: 'Glitch',
    labelEn: 'Glitch',
    descPl: 'Cyfrowe zakłócenia, przesunięcia barw i efekt pasów.',
    descEn: 'Digital interference, hue shift, and scan bars.',
    gradient: 'from-fuchsia-500/85 to-cyan-400/80',
    paramALabelPl: 'Przesunięcie barw',
    paramALabelEn: 'Hue shift',
    paramBLabelPl: 'Zakłócenie',
    paramBLabelEn: 'Intensity',
    isPremium: PREMIUM_EFFECT_IDS.has('glitch'),
  },
  {
    id: 'neon',
    labelPl: 'Neon',
    labelEn: 'Neon',
    descPl: 'Mocny fioletowo-turkusowy blask i wysokie nasycenie.',
    descEn: 'Punchy violet-teal glow with vibrant saturation.',
    gradient: 'from-[#8B5CF6] to-[#20D6C7]',
    paramALabelPl: 'Nasycenie neonu',
    paramALabelEn: 'Neon pop',
    paramBLabelPl: 'Poświata krawędzi',
    paramBLabelEn: 'Edge glow',
    isPremium: PREMIUM_EFFECT_IDS.has('neon'),
  },
  {
    id: 'vhs',
    labelPl: 'VHS',
    labelEn: 'VHS',
    descPl: 'Linie skanowania, szum taśmy magnetycznej i look lat 90.',
    descEn: '90s analog scanlines, magnetic tape haze, and slight drift.',
    gradient: 'from-rose-600/75 via-zinc-800 to-cyan-500/70',
    paramALabelPl: 'Linie skanowania',
    paramALabelEn: 'Scanlines',
    paramBLabelPl: 'Szum taśmy',
    paramBLabelEn: 'Tape noise',
    isPremium: PREMIUM_EFFECT_IDS.has('vhs'),
  },
  {
    id: 'film-grain',
    labelPl: 'Film Grain',
    labelEn: 'Film Grain',
    descPl: 'Organiczne ziarno kliszy analogowej 16/35 mm.',
    descEn: 'Organic 16/35mm analog film grain texture.',
    gradient: 'from-stone-500 via-zinc-700 to-black',
    paramALabelPl: 'Kontrast ziarna',
    paramALabelEn: 'Grain punch',
    paramBLabelPl: 'Gęstość',
    paramBLabelEn: 'Density',
    isPremium: PREMIUM_EFFECT_IDS.has('film-grain'),
  },
  {
    id: 'light-leaks',
    labelPl: 'Light Leaks',
    labelEn: 'Light Leaks',
    descPl: 'Ciepłe prześwietlenia światła na krawędziach kadru.',
    descEn: 'Warm organic sun flares leaking across frame edges.',
    gradient: 'from-orange-500/85 via-rose-500/60 to-amber-200/40',
    paramALabelPl: 'Pozycja flary',
    paramALabelEn: 'Leak angle',
    paramBLabelPl: 'Ciepło światła',
    paramBLabelEn: 'Warmth',
    isPremium: PREMIUM_EFFECT_IDS.has('light-leaks'),
  },
  {
    id: 'motion-blur',
    labelPl: 'Motion Blur',
    labelEn: 'Motion Blur',
    descPl: 'Dynamiczne rozmycie ruchu podkreślające tempo cięć.',
    descEn: 'Directional motion streak enhancing fast transitions.',
    gradient: 'from-sky-500/75 via-slate-700 to-indigo-800',
    paramALabelPl: 'Długość smugi',
    paramALabelEn: 'Streak length',
    paramBLabelPl: 'Kierunek',
    paramBLabelEn: 'Spread',
    isPremium: PREMIUM_EFFECT_IDS.has('motion-blur'),
  },
  {
    id: 'dreamy',
    labelPl: 'Dreamy',
    labelEn: 'Dreamy',
    descPl: 'Bajkowa mgiełka i miękkie, świetliste przejścia.',
    descEn: 'Dreamlike mist haze with soft luminous tones.',
    gradient: 'from-fuchsia-300/75 via-violet-300/60 to-sky-200/50',
    paramALabelPl: 'Mgiełka',
    paramALabelEn: 'Haze',
    paramBLabelPl: 'Rozproszenie',
    paramBLabelEn: 'Diffusion',
    isPremium: PREMIUM_EFFECT_IDS.has('dreamy'),
  },
  {
    id: 'lens-effects',
    labelPl: 'Lens Effects',
    labelEn: 'Lens Effects',
    descPl: 'Optyczna winieta, odblask soczewki i anamorficzna poświata.',
    descEn: 'Optical vignette, subtle lens flare, and anamorphic streak.',
    gradient: 'from-indigo-500/80 via-sky-300/50 to-slate-900',
    paramALabelPl: 'Odblask',
    paramALabelEn: 'Flare boost',
    paramBLabelPl: 'Rozmiar halo',
    paramBLabelEn: 'Halo size',
    isPremium: PREMIUM_EFFECT_IDS.has('lens-effects'),
  },
  {
    id: 'chromatic-aberration',
    labelPl: 'Chromatic Aberration',
    labelEn: 'Chromatic Aberration',
    descPl: 'Rozszczepienie kanałów RGB (cyjan / czerwień) na krawędziach.',
    descEn: 'Split red/cyan optical edge aberration for high-energy shots.',
    gradient: 'from-red-500/80 via-zinc-900 to-cyan-400/80',
    paramALabelPl: 'Rozszczepienie RGB',
    paramALabelEn: 'RGB split',
    paramBLabelPl: 'Kąt aberracji',
    paramBLabelEn: 'Angle',
    isPremium: PREMIUM_EFFECT_IDS.has('chromatic-aberration'),
  },
];

export const STUDIO_EFFECT_MAP: Record<string, StudioEffectSpec> = Object.fromEntries(
  STUDIO_EFFECT_SPECS.map((s) => [s.id, s])
);

export interface StudioFrameSpec {
  id: StudioFrameId;
  labelPl: string;
  labelEn: string;
  descPl: string;
  descEn: string;
  gradient: string;
  isPremium: boolean;
}

export const STUDIO_FRAMES: StudioFrameSpec[] = [
  {
    id: 'none',
    labelPl: 'Brak ramki',
    labelEn: 'No frame',
    descPl: 'Pełny kadr bez obramowania.',
    descEn: 'Clean edge-to-edge canvas.',
    gradient: 'from-[#1B1E26] to-[#0D0E12]',
    isPremium: false,
  },
  {
    id: 'minimal',
    labelPl: 'Minimalna biała',
    labelEn: 'Minimal White',
    descPl: 'Cienka elegancka ramka galeryjna.',
    descEn: 'Crisp thin editorial border.',
    gradient: 'from-zinc-200 via-zinc-500 to-zinc-800',
    isPremium: false,
  },
  {
    id: 'rounded-vignette',
    labelPl: 'Miękkie narożniki',
    labelEn: 'Rounded Matte',
    descPl: 'Ciemna zaokrąglona maska kadru.',
    descEn: 'Dark rounded matte viewport border.',
    gradient: 'from-slate-700 via-zinc-900 to-black',
    isPremium: false,
  },
  {
    id: 'polaroid',
    labelPl: 'Polaroid Instant',
    labelEn: 'Polaroid Instant',
    descPl: 'Klasyczna szeroka ramka z dołem typu instant.',
    descEn: 'Classic instant photo frame with bottom margin.',
    gradient: 'from-stone-100 via-amber-100 to-stone-400',
    isPremium: true,
  },
  {
    id: 'film-strip',
    labelPl: 'Taśma 35 mm',
    labelEn: '35mm Film Strip',
    descPl: 'Kinowe perforacje po bokach kadru.',
    descEn: 'Analog film sprocket perforations on both edges.',
    gradient: 'from-amber-900/70 via-zinc-900 to-black',
    isPremium: true,
  },
  {
    id: 'neon-glow',
    labelPl: 'Neon Frame',
    labelEn: 'Neon Frame',
    descPl: 'Świecąca ramka fioletowo-turkusowa.',
    descEn: 'Luminous violet-cyan neon border.',
    gradient: 'from-[#8B5CF6] to-[#20D6C7]',
    isPremium: true,
  },
  {
    id: 'gold-cinema',
    labelPl: 'Złote Kino',
    labelEn: 'Gold Cinema',
    descPl: 'Subtelna złota linia + kinowe pasy.',
    descEn: 'Subtle gold hairline with cinematic bars.',
    gradient: 'from-[#F5C451] via-amber-700 to-black',
    isPremium: true,
  },
];

export interface CreativeTransitionSpec {
  id: StudioTransitionType;
  label: string;
  descPl: string;
  descEn: string;
  gradient: string;
  isPremium: boolean;
}

export const CREATIVE_TRANSITIONS: CreativeTransitionSpec[] = [
  { id: 'cut', label: 'Cut', descPl: 'Natychmiastowe cięcie rytmiczne.', descEn: 'Instant rhythmic cut.', gradient: 'from-zinc-500 to-zinc-800', isPremium: false },
  { id: 'fade', label: 'Fade / Dissolve', descPl: 'Płynne przenikanie ujęć.', descEn: 'Smooth cross-dissolve.', gradient: 'from-indigo-500/70 to-zinc-900', isPremium: false },
  { id: 'slide-left', label: 'Slide / Wipe', descPl: 'Dynamiczne przesunięcie poziome.', descEn: 'Horizontal wipe motion.', gradient: 'from-cyan-500/70 to-slate-900', isPremium: false },
  { id: 'slide-up', label: 'Slide Up', descPl: 'Płynne wejście kolejnego ujęcia z dołu.', descEn: 'Vertical lift transition.', gradient: 'from-violet-500/70 to-slate-900', isPremium: true },
  { id: 'zoom-fade', label: 'Zoom / Flash', descPl: 'Energetyczne zbliżenie z rozbłyskiem.', descEn: 'Punchy zoom flash cut.', gradient: 'from-amber-400/80 to-purple-800', isPremium: true },
];

export interface CreativeStickerSpec {
  id: string;
  glyph: string;
  labelPl: string;
  labelEn: string;
  category: 'emoji' | 'mood' | 'decorative' | 'vibely';
  isPremium: boolean;
}

export const CREATIVE_STICKERS: CreativeStickerSpec[] = [
  { id: 'stk_fire', glyph: '🔥', labelPl: 'Ogień / Viral', labelEn: 'Fire / Viral', category: 'emoji', isPremium: false },
  { id: 'stk_sparkle', glyph: '✨', labelPl: 'Iskry', labelEn: 'Sparkles', category: 'decorative', isPremium: false },
  { id: 'stk_heart', glyph: '💜', labelPl: 'Serce Vibe', labelEn: 'Vibe Heart', category: 'vibely', isPremium: false },
  { id: 'stk_bolt', glyph: '⚡', labelPl: 'Energia', labelEn: 'Lightning', category: 'mood', isPremium: false },
  { id: 'stk_star', glyph: '⭐', labelPl: 'Gwiazda', labelEn: 'Star', category: 'decorative', isPremium: false },
  { id: 'stk_eyes', glyph: '👀', labelPl: 'Uwaga / Hook', labelEn: 'Eyes / Hook', category: 'emoji', isPremium: false },
  { id: 'stk_camera', glyph: '🎬', labelPl: 'Klaps filmowy', labelEn: 'Clapperboard', category: 'decorative', isPremium: false },
  { id: 'stk_crown', glyph: '👑', labelPl: 'Korona Pro', labelEn: 'Pro Crown', category: 'vibely', isPremium: true },
  { id: 'stk_rocket', glyph: '🚀', labelPl: 'Start / Boost', labelEn: 'Rocket Boost', category: 'mood', isPremium: false },
  { id: 'stk_music', glyph: '🎧', labelPl: 'Słuchawki', labelEn: 'Headphones', category: 'mood', isPremium: true },
  { id: 'stk_trophy', glyph: '🏆', labelPl: 'Top / Zwycięzca', labelEn: 'Trophy', category: 'vibely', isPremium: true },
  { id: 'stk_arrow', glyph: '➡️', labelPl: 'Wskazówka CTA', labelEn: 'CTA Arrow', category: 'decorative', isPremium: false },
];

export interface CreativeAnimationSpec {
  id: StudioTextAnimation;
  labelPl: string;
  labelEn: string;
  descPl: string;
  descEn: string;
  gradient: string;
  isPremium: boolean;
}

export const CREATIVE_ANIMATIONS: CreativeAnimationSpec[] = [
  { id: 'none', labelPl: 'Statyczna', labelEn: 'Static', descPl: 'Natychmiastowe wyświetlenie bez ruchu.', descEn: 'Clean static display.', gradient: 'from-zinc-600 to-zinc-800', isPremium: false },
  { id: 'fade', labelPl: 'Płynne pojawienie', labelEn: 'Smooth Fade', descPl: 'Subtelne rozjaśnienie tekstu i napisów.', descEn: 'Gentle opacity fade-in.', gradient: 'from-sky-500/70 to-slate-900', isPremium: false },
  { id: 'pop', labelPl: 'Dynamiczny Pop', labelEn: 'Dynamic Pop', descPl: 'Energiczne wyskoczenie w rytmie rolki.', descEn: 'Energetic scale pop-in.', gradient: 'from-[#8B5CF6] to-fuchsia-600', isPremium: true },
  { id: 'slide-up', labelPl: 'Wejście z dołu', labelEn: 'Slide Up', descPl: 'Elegancki wjazd napisów z dołu kadru.', descEn: 'Smooth upward slide entrance.', gradient: 'from-[#20D6C7] to-indigo-700', isPremium: true },
];

export interface CreativeFontSpec {
  id: StudioTextFontStyle;
  label: string;
  samplePl: string;
  sampleEn: string;
  cssClass: string;
  isPremium: boolean;
}

export const CREATIVE_FONTS: CreativeFontSpec[] = [
  { id: 'display', label: 'Space Grotesk Display', samplePl: 'MOCNY TYTUŁ', sampleEn: 'BOLD TITLE', cssClass: 'font-display font-bold tracking-tight', isPremium: false },
  { id: 'sans', label: 'Inter Clean Sans', samplePl: 'Nowoczesny styl', sampleEn: 'Clean modern', cssClass: 'font-sans font-semibold', isPremium: false },
  { id: 'serif', label: 'Editorial Serif', samplePl: 'Kinowa elegancja', sampleEn: 'Cinema elegance', cssClass: 'font-serif italic', isPremium: true },
  { id: 'mono', label: 'Tech Monospace', samplePl: '00:15 · PRO CUT', sampleEn: '00:15 · PRO CUT', cssClass: 'font-mono tracking-wider', isPremium: false },
  { id: 'handwritten', label: 'Creator Handwritten', samplePl: 'Mój vlog z podróży', sampleEn: 'My travel vlog', cssClass: 'italic font-medium tracking-wide', isPremium: true },
];

export interface CreativeBackgroundSpec {
  id: VibeItem['backdropVariant'];
  labelPl: string;
  labelEn: string;
  descPl: string;
  descEn: string;
  gradient: string;
  isPremium: boolean;
}

export const CREATIVE_BACKGROUNDS: CreativeBackgroundSpec[] = [
  { id: 'violet-blue', labelPl: 'Studio Neon Violet', labelEn: 'Studio Neon Violet', descPl: 'Charakterystyczny fioletowo-niebieski gradient.', descEn: 'Signature violet and blue ambient glow.', gradient: 'from-[#8B5CF6] to-[#38BDF8]', isPremium: false },
  { id: 'none', labelPl: 'Głęboka czerń', labelEn: 'Pure Dark', descPl: 'Czyste ciemne tło kinowe #09090D.', descEn: 'Clean dark matte cinema canvas.', gradient: 'from-[#14161C] to-[#09090D]', isPremium: false },
  { id: 'mint-navy', labelPl: 'Teal Midnight', labelEn: 'Teal Midnight', descPl: 'Miętowo-granatowe tło dla vlogów i tech.', descEn: 'Cool teal-navy gradient for tech & vlogs.', gradient: 'from-[#20D6C7] to-[#1e1b4b]', isPremium: true },
  { id: 'lavender-mist', labelPl: 'Lavender Mist', labelEn: 'Lavender Mist', descPl: 'Delikatna lawendowa poświata estetyczna.', descEn: 'Soft pastel lavender haze.', gradient: 'from-[#C4B5FD] to-[#312E81]', isPremium: true },
];

export const CREATIVE_LIBRARY_CATEGORIES: Array<{
  id: CreativeLibraryCategoryId;
  labelPl: string;
  labelEn: string;
}> = [
  { id: 'effects', labelPl: 'Efekty', labelEn: 'Effects' },
  { id: 'filters', labelPl: 'Filtry', labelEn: 'Filters' },
  { id: 'transitions', labelPl: 'Przejścia', labelEn: 'Transitions' },
  { id: 'stickers', labelPl: 'Naklejki', labelEn: 'Stickers' },
  { id: 'animations', labelPl: 'Animacje', labelEn: 'Animations' },
  { id: 'fonts', labelPl: 'Czcionki', labelEn: 'Fonts' },
  { id: 'backgrounds', labelPl: 'Tła', labelEn: 'Backgrounds' },
  { id: 'frames', labelPl: 'Ramki', labelEn: 'Frames' },
  { id: 'music', labelPl: 'Muzyka', labelEn: 'Music' },
  { id: 'templates', labelPl: 'Szablony', labelEn: 'Templates' },
];
