import { StudioEffectId } from '../utils/studioPreferences';

export type StudioPremiumFeatureId =
  | 'overview'
  | 'ai_edit'
  | 'ai_script'
  | 'ai_hook'
  | 'ai_quality'
  | 'ai_retention'
  | 'multilang_subtitles'
  | 'pro_color_grading'
  | 'pro_filters_presets'
  | 'pro_effects_anim'
  | 'export_pro'
  | 'cloud_sync'
  | 'premium_library'
  | 'pro_timeline_12'
  | 'motion_tracking'
  | 'scene_detection'
  | 'smart_beat_sync'
  | 'ai_storyboard'
  | 'ai_scene_selection'
  | 'ai_chapters'
  | 'ai_assistant'
  | 'ai_voice_cleanup'
  | 'ai_audio_ducking'
  | 'ai_reframe'
  | 'ai_suggestions';

export const PREMIUM_EFFECT_IDS: ReadonlySet<StudioEffectId> = new Set([
  'glitch',
  'neon',
  'cinematic',
  'vintage',
  'creative',
  'vhs',
  'light-leaks',
  'motion-blur',
  'lens-effects',
  'chromatic-aberration',
]);

export const PREMIUM_TEMPLATE_IDS: ReadonlySet<string> = new Set([
  'tpl-travel-diary',
  'tpl-cinema-noir',
  'tpl-music-drop',
]);

export const PREMIUM_SUBTITLE_ANIMATION_IDS: ReadonlySet<string> = new Set([
  'karaoke',
  'word-highlight',
  'bounce',
  'glitch',
  'wave',
]);

export interface StudioPremiumFeatureSpec {
  id: StudioPremiumFeatureId;
  titlePl: string;
  titleEn: string;
  taglinePl: string;
  taglineEn: string;
  previewSummaryPl: string;
  previewSummaryEn: string;
  unlocksPl: string[];
  unlocksEn: string[];
  sampleLabelPl: string;
  sampleLabelEn: string;
}

export const STUDIO_FREE_BENEFITS: Array<{ pl: string; en: string }> = [
  { pl: 'Podstawowe przycinanie', en: 'Basic trimming' },
  { pl: 'Muzyka', en: 'Music' },
  { pl: 'Tekst', en: 'Text' },
  { pl: 'Naklejki', en: 'Stickers' },
  { pl: 'Podstawowe efekty', en: 'Basic effects' },
  { pl: 'Podstawowe filtry', en: 'Basic filters' },
  { pl: 'Napisy automatyczne', en: 'Auto captions' },
  { pl: 'Przejścia', en: 'Transitions' },
  { pl: 'Warstwy', en: 'Layers' },
  { pl: 'Tła', en: 'Backgrounds' },
  { pl: 'Eksport 1080p', en: '1080p export' },
  { pl: 'Podstawowe szablony', en: 'Basic templates' },
];

export const STUDIO_PREMIUM_BENEFITS: Array<{ pl: string; en: string }> = [
  { pl: 'Filtry Pro', en: 'Pro filters' },
  { pl: 'Zaawansowana korekcja kolorów', en: 'Advanced color grading' },
  { pl: 'Własne presety', en: 'Custom presets' },
  { pl: 'AI Editing', en: 'AI Editing' },
  { pl: 'AI Script', en: 'AI Script' },
  { pl: 'AI Storyboard', en: 'AI Storyboard' },
  { pl: 'AI Retention', en: 'AI Retention' },
  { pl: 'Tłumaczenia napisów na 50 języków', en: '50-language caption translation' },
  { pl: 'Zaawansowane efekty', en: 'Advanced effects' },
  { pl: 'Eksport 1440p i 4K', en: '1440p & 4K export' },
  { pl: '60 FPS', en: '60 FPS' },
  { pl: 'Wysoki bitrate', en: 'High bitrate' },
];

export const STUDIO_PREMIUM_FEATURES: Record<StudioPremiumFeatureId, StudioPremiumFeatureSpec> = {
  overview: {
    id: 'overview',
    titlePl: 'Vibely Studio FREE vs PREMIUM',
    titleEn: 'Vibely Studio FREE vs PREMIUM',
    taglinePl: 'Pełny podstawowy montaż zawsze za darmo. Premium dodaje AI, kolor Pro i eksport 4K.',
    taglineEn: 'Complete core editing stays free. Premium adds AI tools, pro color, and 4K export.',
    previewSummaryPl: 'Porównaj spokojnie oba plany bez ukrytych blokad podstawowego montażu.',
    previewSummaryEn: 'Compare both plans calmly with full core editing unlocked on Free.',
    unlocksPl: [
      'Wszystkie narzędzia AI (montaż, scenariusze, hooki, jakość i retencja)',
      'Napisy AI do 50 języków i eksport zbiorczy .SRT/.VTT',
      'Pełny grading 15 suwaków, filtry Cinematic/Moody/Vintage i presety',
      'Eksport 1440p, 4K, 60 FPS oraz synchronizacja między urządzeniami',
    ],
    unlocksEn: [
      'Full AI suite (smart edit, scripts, hooks, quality & retention)',
      'Multilingual AI captions in up to 50 languages & batch .SRT/.VTT',
      '15-control pro color grading, Cinematic/Moody/Vintage filters & presets',
      '1440p, 4K, 60 FPS export and cross-device cloud sync',
    ],
    sampleLabelPl: 'Podgląd planów',
    sampleLabelEn: 'Plan overview',
  },
  ai_edit: {
    id: 'ai_edit',
    titlePl: 'Zaawansowany montaż AI',
    titleEn: 'Advanced AI Editing',
    taglinePl: 'Automatyczne propozycje przycięć, tempa, przejść i stylu pod długość 30s–5 min.',
    taglineEn: 'Automated cut, pacing, transition, and style variants for 30s–5m videos.',
    previewSummaryPl: 'Zobacz przykładowy plan montażowy wygenerowany dla Twojego projektu.',
    previewSummaryEn: 'Preview a sample AI edit plan tailored to your project.',
    unlocksPl: [
      'Wiele wariantów montażu (dynamiczny, kinowy, storytelling)',
      'Dobór przycięć i długości klipów pod rytm muzyki',
      'Automatyczne sugestie filtra, efektu, przejść i stylu napisów',
      'Obsługa zarówno krótkich rolek (30s), jak i materiałów do 5 minut',
    ],
    unlocksEn: [
      'Multiple cut variants (dynamic, cinematic, storytelling)',
      'Beat-aware trim suggestions per clip',
      'Automatic filter, effect, transition, and caption style matching',
      'Built for both 30s reels and 5-minute vlogs',
    ],
    sampleLabelPl: 'Przykładowy plan montażu AI',
    sampleLabelEn: 'Sample AI edit plan',
  },
  ai_script: {
    id: 'ai_script',
    titlePl: 'Scenariusze i storyboardy AI',
    titleEn: 'AI Scripts & Storyboards',
    taglinePl: 'Gotowy podział na ujęcia z czasem, opisem kadru i tekstem lektora.',
    taglineEn: 'Structured shot-by-shot breakdown with timing, visuals, and voiceover.',
    previewSummaryPl: 'Sprawdź, jak wygląda gotowy storyboard z podziałem na sekundy.',
    previewSummaryEn: 'Explore how a timed shot-by-shot storyboard is structured.',
    unlocksPl: [
      'Kompletny scenariusz dopasowany do 30s, 60s, 90s, 3 min lub 5 min',
      'Storyboard z instrukcją, co dokładnie pokazać w każdym ujęciu',
      'Wstawianie gotowych kwestii jednym kliknięciem na oś napisów',
      'Automatyczne zakończenie z wyraźnym wezwaniem do działania (CTA)',
    ],
    unlocksEn: [
      'Full scripts tailored for 30s, 60s, 90s, 3m, or 5m videos',
      'Shot-by-shot storyboard guidance for every visual beat',
      'One-tap insertion into your timed captions track',
      'Built-in ending CTA matched to your video mood',
    ],
    sampleLabelPl: 'Przykładowy storyboard',
    sampleLabelEn: 'Sample storyboard',
  },
  ai_hook: {
    id: 'ai_hook',
    titlePl: 'AI Hook Generator',
    titleEn: 'AI Hook Generator',
    taglinePl: 'Mocne otwarcia na pierwsze 3 sekundy, które zatrzymują przewijanie.',
    taglineEn: 'High-retention openers for the critical first 3 seconds.',
    previewSummaryPl: 'Podejrzyj przykładowe warianty otwarć dopasowane do formatu rolki.',
    previewSummaryEn: 'Inspect sample opening hooks built for short-form retention.',
    unlocksPl: [
      'Warianty hooków: ciekawość, kontrast, pytanie oraz szybka obietnica',
      'Wskazówki wizualne do pierwszego kadru i ruchu kamery',
      'Dodawanie wybranego hooka jako gotowej warstwy tekstu na start filmu',
      'Oznaczenie dopasowania do krótkich rolek i dłuższych filmów',
    ],
    unlocksEn: [
      'Hook styles: curiosity, contrast, question, and quick payoff',
      'Visual staging cues for your opening frame',
      'One-tap insertion as a text layer at 00:00',
      'Tailored for Reels, TikToks, Shorts, and longer vlogs',
    ],
    sampleLabelPl: 'Przykładowe otwarcia (0–3s)',
    sampleLabelEn: 'Sample openers (0–3s)',
  },
  ai_quality: {
    id: 'ai_quality',
    titlePl: 'AI analiza jakości filmu',
    titleEn: 'AI Video Quality Audit',
    taglinePl: 'Sprawdzenie kompozycji, dźwięku, napisów, tempa i gotowości do publikacji.',
    taglineEn: 'Evaluate framing, audio balance, captions, pacing, and publish readiness.',
    previewSummaryPl: 'Zobacz przykładowy raport jakości z konkretnymi punktami do poprawy.',
    previewSummaryEn: 'Review a sample quality report with concrete improvements.',
    unlocksPl: [
      'Ocena techniczna: długość, liczba cięć, audio i obecność napisów',
      'Wykrywanie słabych miejsc w pierwszych sekundach i końcówce',
      'Lista konkretnych kroków, które poprawiają odbiór bez ponownego nagrywania',
      'Czytelne podsumowanie mocnych stron projektu',
    ],
    unlocksEn: [
      'Technical checks for length, cut count, audio mix, and captions',
      'Early drop-off and ending review',
      'Actionable fixes without needing a reshoot',
      'Clear summary of project strengths',
    ],
    sampleLabelPl: 'Przykładowy raport jakości',
    sampleLabelEn: 'Sample quality report',
  },
  ai_retention: {
    id: 'ai_retention',
    titlePl: 'Analiza retencji i rekomendacje',
    titleEn: 'Retention Analysis & Fixes',
    taglinePl: 'Podgląd krzywej utrzymania uwagi widza i wskazówki, w której sekundzie dodać cięcie.',
    taglineEn: 'Estimated attention curve showing exact moments to tighten pacing.',
    previewSummaryPl: 'Obejrzyj przykładową krzywą retencji z zaznaczonymi momentami poprawy.',
    previewSummaryEn: 'Inspect a sample retention curve with timestamped fixes.',
    unlocksPl: [
      'Prognozowana krzywa uwagi od 0:00 do końca materiału',
      'Wskazanie sekund narażonych na największy spadek oglądalności',
      'Rekomendacje B-rollu, zmiany kadru i dynamicznych napisów',
      'Optymalizacja pod krótkie rolki i materiały do 5 minut',
    ],
    unlocksEn: [
      'Estimated attention curve from 0:00 to the end of your video',
      'Pinpoints seconds with the highest viewer drop-off risk',
      'Actionable B-roll, zoom, and caption refresh cues',
      'Tuned for both short reels and 5-minute stories',
    ],
    sampleLabelPl: 'Przykładowa krzywa retencji',
    sampleLabelEn: 'Sample retention curve',
  },
  multilang_subtitles: {
    id: 'multilang_subtitles',
    titlePl: 'Wielojęzyczne napisy AI (50 języków)',
    titleEn: 'Multilingual AI Captions (50 Languages)',
    taglinePl: 'Tłumacz i synchronizuj ścieżki napisów na 50 języków z obsługą RTL.',
    taglineEn: 'Translate and sync caption tracks across 50 languages including RTL.',
    previewSummaryPl: 'Jeden język napisów jest zawsze FREE. Zobacz podgląd przełączania 50 ścieżek.',
    previewSummaryEn: 'One caption language is always FREE. Preview instant 50-language switching.',
    unlocksPl: [
      'Automatyczne tłumaczenie gotowych napisów na 50 języków',
      'Natychmiastowe przełączanie zsynchronizowanych ścieżek językowych',
      'Pełna obsługa języków RTL (arabski, hebrajski, perski, urdu)',
      'Zbiorczy eksport wszystkich ścieżek do plików .SRT i .VTT',
    ],
    unlocksEn: [
      'Translate existing captions into up to 50 languages',
      'Instant switching between time-synced language tracks',
      'Full RTL support (Arabic, Hebrew, Persian, Urdu)',
      'Batch download all language tracks as .SRT and .VTT',
    ],
    sampleLabelPl: 'Podgląd tłumaczenia ścieżki',
    sampleLabelEn: 'Sample multilingual track',
  },
  pro_color_grading: {
    id: 'pro_color_grading',
    titlePl: 'Profesjonalna korekcja kolorystyczna',
    titleEn: 'Professional Color Grading',
    taglinePl: 'Pełny zestaw 15 suwaków: światła, cienie, biele, czernie, temperatura, odcień, ostrość i ziarno.',
    taglineEn: 'Full 15-slider grading suite: highlights, shadows, whites, blacks, temp, tint, sharpness & grain.',
    previewSummaryPl: 'Podstawowe 5 regulacji (jasność, kontrast, nasycenie, ekspozycja, winieta) zostaje w FREE.',
    previewSummaryEn: 'Core 5 sliders remain FREE. Test pro grading sliders live before upgrading.',
    unlocksPl: [
      'Światła, Cienie, Biele i Czernie dla precyzyjnej dynamiki obrazu',
      'Temperatura barwowa i Odcień (Tint) pod filmowy balans bieli',
      'Ostrość, Klarowność, Wyblaknięcie (Fade) i Ziarno filmowe',
      'Porównanie oryginału z efektem końcowym w czasie rzeczywistym',
    ],
    unlocksEn: [
      'Highlights, Shadows, Whites, and Blacks for dynamic range control',
      'Color Temperature & Tint for cinematic white balance',
      'Sharpness, Clarity, Fade, and organic film Grain',
      'Real-time before/after comparison on video and photo',
    ],
    sampleLabelPl: 'Porównanie FREE vs PREMIUM',
    sampleLabelEn: 'FREE vs PREMIUM sliders',
  },
  pro_filters_presets: {
    id: 'pro_filters_presets',
    titlePl: 'Filtry i własne presety Premium',
    titleEn: 'Premium Filters & Custom Presets',
    taglinePl: 'Kolekcje Cinematic, Moody i Vintage oraz zapisywanie własnych looków.',
    taglineEn: 'Cinematic, Moody, and Vintage collections plus custom saved presets.',
    previewSummaryPl: 'Możesz najpierw obejrzeć wygląd filtrów bezpośrednio na swoim materiale.',
    previewSummaryEn: 'Preview every Cinematic, Moody, and Vintage look on your footage first.',
    unlocksPl: [
      'Wszystkie filtry z kategorii Cinematic, Moody i Vintage',
      'Tworzenie, nazywanie i edycja własnych presetów kolorystycznych',
      'Kopiowanie tego samego zestawu ustawień na wszystkie klipy projektu',
      'Szybkie przywracanie zapisanych presetów w kolejnych filmach',
    ],
    unlocksEn: [
      'Full access to Cinematic, Moody, and Vintage filter packs',
      'Create, rename, edit, and reuse your own grading presets',
      'Apply a complete look across every clip in one click',
      'Instant preset library across future projects',
    ],
    sampleLabelPl: 'Kolekcje i presety Premium',
    sampleLabelEn: 'Premium packs & presets',
  },
  pro_effects_anim: {
    id: 'pro_effects_anim',
    titlePl: 'Zaawansowane efekty i animacje',
    titleEn: 'Advanced Effects & Animations',
    taglinePl: 'Efekty Glitch, Neon, Cinematic, Vintage, Creative oraz animacje karaoke i słowo-po-słowie.',
    taglineEn: 'Glitch, Neon, Cinematic, Vintage, Creative FX plus karaoke & word-highlight animations.',
    previewSummaryPl: 'Przetestuj efekty i animacje na żywo w oknie podglądu przed decyzją o planie.',
    previewSummaryEn: 'Preview effects and caption motion live before unlocking.',
    unlocksPl: [
      'Efekty wizualne: Glitch, Neon, Cinematic, Vintage i Creative',
      'Animacje napisów: Karaoke i dynamiczne podświetlanie słowa po słowie',
      'Kontrola czasu trwania animacji i prędkości podświetlania',
      'Spójny eksport efektów w wysokiej rozdzielczości',
    ],
    unlocksEn: [
      'Visual effects: Glitch, Neon, Cinematic, Vintage, and Creative',
      'Caption animations: Karaoke and dynamic word-highlight sync',
      'Custom duration and speed controls per animation',
      'Crisp rendering preserved in exported video',
    ],
    sampleLabelPl: 'Podgląd efektów i animacji',
    sampleLabelEn: 'Effects & animation preview',
  },
  export_pro: {
    id: 'export_pro',
    titlePl: 'Eksport 1440p, 4K, 60 FPS i wysoki bitrate',
    titleEn: '1440p, 4K, 60 FPS & High-Bitrate Export',
    taglinePl: 'Maksymalna ostrość i płynność obrazu do publikacji na wszystkich platformach.',
    taglineEn: 'Maximum sharpness and frame-rate smoothness for every platform.',
    previewSummaryPl: 'Eksport 720p/1080p (30 FPS) jest darmowy. Sprawdź różnicę jakości i bitrate.',
    previewSummaryEn: '720p/1080p (30 FPS) is always free. Compare resolution and bitrate targets.',
    unlocksPl: [
      'Rozdzielczości QHD 1440p oraz Ultra HD 4K',
      'Wysoka płynność 50 FPS oraz 60 FPS',
      'Profil wysokiego bitrate dla minimalnej kompresji szczegółów',
      'Sprawne renderowanie MP4 i WebM bez znaku wodnego',
    ],
    unlocksEn: [
      'QHD 1440p and Ultra HD 4K export resolutions',
      'High frame rates: 50 FPS and 60 FPS',
      'High-bitrate master profile for crisp detail preservation',
      'Watermark-free MP4 and WebM export',
    ],
    sampleLabelPl: 'Porównanie profili eksportu',
    sampleLabelEn: 'Export profile comparison',
  },
  cloud_sync: {
    id: 'cloud_sync',
    titlePl: 'Synchronizacja projektów między urządzeniami',
    titleEn: 'Cross-Device Project Sync',
    taglinePl: 'Rozpocznij montaż na telefonie, dokończ na tablecie lub komputerze.',
    taglineEn: 'Start cutting on phone, finish on tablet or desktop.',
    previewSummaryPl: 'Projekty lokalne i autozapis zawsze działają w FREE. Chmura łączy wszystkie urządzenia.',
    previewSummaryEn: 'Local projects and autosave are always free. Cloud sync links all devices.',
    unlocksPl: [
      'Automatyczna synchronizacja szkiców i zmian między urządzeniami',
      'Bezpieczna kopia zapasowa projektów przypisana do Twojego konta',
      'Szybkie przechodzenie między wersją mobilną, tabletową i desktopową',
      'Ochrona przed utratą pracy po zmianie przeglądarki lub telefonu',
    ],
    unlocksEn: [
      'Automatic draft syncing across phone, tablet, and desktop',
      'Secure account-linked project backups',
      'Seamless handoff between mobile and desktop workspaces',
      'Protection when switching browsers or devices',
    ],
    sampleLabelPl: 'Przepływ pracy między urządzeniami',
    sampleLabelEn: 'Cross-device workflow',
  },
  premium_library: {
    id: 'premium_library',
    titlePl: 'Premium biblioteka zasobów',
    titleEn: 'Premium Asset Library',
    taglinePl: 'Wyselekcjonowane szablony filmowe, pakiety przejść i gotowe zestawy stylistyczne.',
    taglineEn: 'Curated cinematic templates, motion kits, and ready-made visual styles.',
    previewSummaryPl: 'Większość szablonów jest dostępna w FREE. Pakiety Premium przyspieszają montaż premium.',
    previewSummaryEn: 'Most templates stay FREE. Premium packs accelerate cinematic production.',
    unlocksPl: [
      'Kinowe szablony Premium (np. Kinowy Noir, Dziennik Podróży, Klubowy Drop)',
      'Gotowe połączenia proporcji, filtrów, efektów i rytmu cięć',
      'Priorytetowy dostęp do nowych kolekcji stylów i szablonów',
      'Pełna swoboda edycji każdego elementu szablonu',
    ],
    unlocksEn: [
      'Curated Premium templates (Cinema Noir, Travel Diary, Music Drop)',
      'Pre-tuned combinations of aspect ratio, filter, FX, and pacing',
      'Early access to new visual style collections',
      'Full editing freedom across every template layer',
    ],
    sampleLabelPl: 'Podgląd szablonów Premium',
    sampleLabelEn: 'Premium library preview',
  },
  pro_timeline_12: {
    id: 'pro_timeline_12',
    titlePl: 'Rozszerzona oś czasu (12 ścieżek)',
    titleEn: 'Expanded 12-Track Timeline',
    taglinePl: 'Rozbuduj 7 darmowych ścieżek do pełnych 12 warstw pod złożone projekty do 5 minut.',
    taglineEn: 'Expand 7 free tracks to 12 independent layers for complex edits up to 5 minutes.',
    previewSummaryPl: 'W planie FREE masz pełne 7 niezależnych ścieżek z blokowaniem, ukrywaniem, markerami i grupowaniem.',
    previewSummaryEn: 'FREE gives you 7 full independent tracks with lock, hide, markers, and grouping.',
    unlocksPl: [
      '5 dodatkowych ścieżek: B-roll, Lektor (Voiceover), Naklejki Pro, SFX oraz Warstwa korekcji',
      'Niezależne blokowanie i ukrywanie dla każdej z 12 ścieżek',
      'Łatwiejsza organizacja wielowątkowych filmów do 5 minut i 24 segmentów',
      'Pełna płynność na telefonach, tabletach i komputerach',
    ],
    unlocksEn: [
      '5 extra tracks: B-roll, Voiceover, Pro Stickers, SFX & Adjustment Layer',
      'Independent lock and hide controls for all 12 tracks',
      'Cleaner layering for multi-clip edits up to 5 minutes and 24 segments',
      'Smooth responsiveness across phone, tablet, and desktop',
    ],
    sampleLabelPl: 'Struktura ścieżek 7 FREE vs 12 PREMIUM',
    sampleLabelEn: 'Track layout: 7 FREE vs 12 PREMIUM',
  },
  motion_tracking: {
    id: 'motion_tracking',
    titlePl: 'Motion Tracking (Śledzenie obiektu)',
    titleEn: 'Motion Tracking',
    taglinePl: 'Przypnij napis, naklejkę lub kadr do poruszającego się obiektu na wideo.',
    taglineEn: 'Pin text, stickers, or framing directly to a moving subject in your video.',
    previewSummaryPl: 'Zobacz podgląd ramki śledzenia i ścieżki klatek kluczowych bezpośrednio na scenie.',
    previewSummaryEn: 'Preview the live tracking target box and keyframe path directly on stage.',
    unlocksPl: [
      'Definiowanie punktu śledzenia bezpośrednio na podglądzie wideo',
      'Automatyczne generowanie klatek kluczowych ruchu obiektu',
      'Przypinanie tekstów, naklejek i napisów do wybranego obiektu',
      'Ręczna korekta pozycji i skali w dowolnym momencie',
    ],
    unlocksEn: [
      'Place a tracking target directly on the video preview stage',
      'Automatic motion keyframe path generation',
      'Attach text, stickers, or labels to follow the target',
      'Manual keyframe position and scale fine-tuning',
    ],
    sampleLabelPl: 'Podgląd ścieżki śledzenia',
    sampleLabelEn: 'Tracking path preview',
  },
  scene_detection: {
    id: 'scene_detection',
    titlePl: 'Scene Detection (Wykrywanie scen)',
    titleEn: 'Automatic Scene Detection',
    taglinePl: 'Automatyczna analiza cięć i zmian ujęć z propozycją markerów na osi czasu.',
    taglineEn: 'Automatically detect shot changes and place actionable cut markers on the timeline.',
    previewSummaryPl: 'Przetestuj, jak system wykrywa zmiany scen i proponuje punkty podziału klipów.',
    previewSummaryEn: 'See how scene boundaries are detected and surfaced as timeline cut points.',
    unlocksPl: [
      'Automatyczne wyszukiwanie zmian kadrów w długich nagraniach',
      'Dodawanie wykrytych scen jako markerów jednym kliknięciem',
      'Szybkie przygotowanie klipów do dynamicznego montażu',
      'Współpraca z wykrywaniem ciszy i rytmem muzyki',
    ],
    unlocksEn: [
      'Automatic shot-boundary scanning across long clips',
      'One-tap insertion of detected scenes as timeline markers',
      'Faster prep for dynamic short-form cuts',
      'Pairs with silence detection and beat markers',
    ],
    sampleLabelPl: 'Przykładowa analiza zmian scen',
    sampleLabelEn: 'Sample scene scan',
  },
  smart_beat_sync: {
    id: 'smart_beat_sync',
    titlePl: 'Inteligentny Beat Sync',
    titleEn: 'Smart Beat Sync',
    taglinePl: 'Automatyczne dopasowanie długości wszystkich klipów do tempa (BPM) muzyki.',
    taglineEn: 'Automatically align every clip cut across your timeline to the music BPM.',
    previewSummaryPl: 'Podstawowe przyciąganie głowicy do rytmu jest zawsze FREE. Smart Sync automatycznie przycina całą sekwencję.',
    previewSummaryEn: 'Basic beat snapping stays FREE. Smart Sync automatically trims your whole cut sequence.',
    unlocksPl: [
      'Jednym kliknięciem dopasuj wszystkie segmenty do najbliższych uderzeń BPM',
      'Tryby tempa: co 2, 4 lub 8 uderzeń (szybka rolka / płynny vlog)',
      'Automatyczne markery rytmiczne zsynchronizowane z muzyką',
      'Zachowanie spójności z przejściami i efektami',
    ],
    unlocksEn: [
      'One-click alignment of every segment to the nearest BPM beat',
      'Pacing modes: every 2, 4, or 8 beats (fast reel or smooth vlog)',
      'Synced beat markers placed automatically on the timeline',
      'Preserves transitions and visual effects',
    ],
    sampleLabelPl: 'Porównanie cięć do rytmu BPM',
    sampleLabelEn: 'Beat-aligned cut preview',
  },
  ai_storyboard: {
    id: 'ai_storyboard',
    titlePl: 'AI Storyboard',
    titleEn: 'AI Storyboard',
    taglinePl: 'Podział scenariusza na sceny z propozycjami ujęć, kadrów i czasu.',
    taglineEn: 'Break any script into visual scenes with shot framing and timing.',
    previewSummaryPl: 'Każdą propozycję sceny możesz osobno zaakceptować jako napis lub marker, albo odrzucić.',
    previewSummaryEn: 'Accept or reject each storyboard scene individually without overwriting your project.',
    unlocksPl: [
      'Automatyczny podział filmu na logiczne sceny z opisem ujęcia',
      'Sugestie ruchu kamery i planu filmowego (zbliżenie, półzbliżenie, detal)',
      'Wstawianie scen jako napisów lub markerów na osi czasu po akceptacji',
    ],
    unlocksEn: [
      'Structured scene breakdowns with shot descriptions',
      'Framing and camera movement guidance per scene',
      'One-tap accept into captions or timeline markers',
    ],
    sampleLabelPl: 'Podgląd storyboardu AI',
    sampleLabelEn: 'AI storyboard preview',
  },
  ai_scene_selection: {
    id: 'ai_scene_selection',
    titlePl: 'AI Scene Selection',
    titleEn: 'AI Scene Selection',
    taglinePl: 'Ocena zaimportowanych klipów i wskazanie najmocniejszych ujęć.',
    taglineEn: 'Rank imported clips and highlight the strongest opening shots.',
    previewSummaryPl: 'AI wskazuje najlepsze ujęcia i proponuje kolejność — zmiany trafiają do filmu dopiero po kliknięciu Akceptuj.',
    previewSummaryEn: 'AI scores your clips and suggests order — applied only when you approve.',
    unlocksPl: [
      'Punktacja każdego klipu pod kątem dynamiki i roli w filmie',
      'Wskazanie najlepszego klipu na pierwsze 3 sekundy (hook)',
      'Opcjonalne uporządkowanie sekwencji po ręcznej akceptacji',
    ],
    unlocksEn: [
      'Scoring across every imported clip for pacing and impact',
      'Identifies the strongest opening hook shot',
      'Optional reorder applied only after approval',
    ],
    sampleLabelPl: 'Podgląd wyboru scen AI',
    sampleLabelEn: 'AI scene selection preview',
  },
  ai_chapters: {
    id: 'ai_chapters',
    titlePl: 'AI Chapter Generator',
    titleEn: 'AI Chapter Generator',
    taglinePl: 'Automatyczne rozdziały filmu gotowe do opisu i na oś czasu.',
    taglineEn: 'Automatic timestamped video chapters for descriptions and markers.',
    previewSummaryPl: 'Dodaj rozdziały do opisu i jako markery na osi czasu jednym kliknięciem Akceptuj.',
    previewSummaryEn: 'Accept chapters into your description and timeline markers anytime.',
    unlocksPl: [
      'Tworzenie rozdziałów dopasowanych do rzeczywistej długości klipów',
      'Dodawanie znaczników czasu bezpośrednio do opisu publikacji',
      'Opcjonalne przeniesienie rozdziałów jako markerów na oś czasu',
    ],
    unlocksEn: [
      'Chapters matched to real clip durations and transitions',
      'Insert formatted timestamps directly into your post description',
      'Mirror chapters as clickable timeline markers',
    ],
    sampleLabelPl: 'Podgląd rozdziałów AI',
    sampleLabelEn: 'AI chapter preview',
  },
  ai_assistant: {
    id: 'ai_assistant',
    titlePl: 'AI Video Assistant',
    titleEn: 'AI Video Assistant',
    taglinePl: 'Konkretne wskazówki dotyczące cięć, długości scen, muzyki i napisów.',
    taglineEn: 'Context-aware suggestions for cuts, pacing, music, and captions.',
    previewSummaryPl: 'Każda sugestia asystenta jest osobną kartą z przyciskami Akceptuj i Odrzuć.',
    previewSummaryEn: 'Each assistant suggestion arrives as an individual Accept/Reject card.',
    unlocksPl: [
      'Propozycje skrócenia zbyt długich klipów i poprawy rytmu',
      'Rekomendacje muzyki, BPM i zagęszczenia napisów',
      'Bezpieczne stosowanie pojedynczych sugestii bez nadpisywania całości',
    ],
    unlocksEn: [
      'Actionable trim tips for long or flat shots',
      'Music balance, BPM, and caption density recommendations',
      'Apply individual tips safely without overwriting your edit',
    ],
    sampleLabelPl: 'Podgląd asystenta wideo',
    sampleLabelEn: 'AI video assistant preview',
  },
  ai_voice_cleanup: {
    id: 'ai_voice_cleanup',
    titlePl: 'AI Voice Cleanup',
    titleEn: 'AI Voice Cleanup',
    taglinePl: 'Redukcja szumów i poprawa czytelności głosu w nagraniu.',
    taglineEn: 'Reduce background noise and boost vocal clarity.',
    previewSummaryPl: 'Wybierz profil oczyszczania głosu i porównaj przed akceptacją.',
    previewSummaryEn: 'Choose a vocal clarity profile and approve before applying.',
    unlocksPl: [
      'Gotowe profile: Delikatny, Studyjny, Podcast i Redukcja sybilantów',
      'Automatyczne wyrównanie głośności ścieżki głosowej',
      'Pełna możliwość cofnięcia lub odrzucenia zmian',
    ],
    unlocksEn: [
      'Profiles: Mild, Studio Vocal, Podcast Crisp, and De-ess',
      'Automatic vocal presence leveling',
      'Easy reject or undo anytime',
    ],
    sampleLabelPl: 'Profile oczyszczania głosu',
    sampleLabelEn: 'Voice cleanup profiles',
  },
  ai_audio_ducking: {
    id: 'ai_audio_ducking',
    titlePl: 'AI Audio Ducking',
    titleEn: 'AI Audio Ducking',
    taglinePl: 'Automatyczne ściszanie muzyki podczas wypowiedzi.',
    taglineEn: 'Automatically lower background music during speech.',
    previewSummaryPl: 'Dobierz głębokość tłumienia muzyki (-6 / -10 / -14 dB) i zatwierdź zmianę.',
    previewSummaryEn: 'Pick ducking depth (-6 / -10 / -14 dB) and apply with approval.',
    unlocksPl: [
      'Automatyczne wyciszanie podkładu muzycznego pod dialogiem',
      'Trzy poziomy tłumienia dopasowane do vlogów, tutoriali i rolek',
      'Natychmiastowy podgląd w odtwarzaczu Studio',
    ],
    unlocksEn: [
      'Automatic music lowering beneath spoken narration',
      'Three depth presets tuned for vlogs, tutorials, and reels',
      'Live preview right inside Studio playback',
    ],
    sampleLabelPl: 'Poziomy Audio Ducking',
    sampleLabelEn: 'Audio ducking levels',
  },
  ai_reframe: {
    id: 'ai_reframe',
    titlePl: 'AI Reframe',
    titleEn: 'AI Reframe',
    taglinePl: 'Inteligentne dopasowanie kadru do proporcji 9:16, 4:5, 1:1 i 16:9.',
    taglineEn: 'Smart framing across 9:16, 4:5, 1:1, and 16:9 aspect ratios.',
    previewSummaryPl: 'Porównaj propozycję kadrowania pod docelową platformę i zaakceptuj jednym kliknięciem.',
    previewSummaryEn: 'Compare framing proposals per platform and approve to apply.',
    unlocksPl: [
      'Automatyczny dobór punktu ostrości Smart Crop (twarz / środek / detal)',
      'Szybkie przygotowanie wersji pod TikTok, Reels, YouTube i Feed',
      'Brak automatycznego przycinania bez Twojej zgody',
    ],
    unlocksEn: [
      'Smart Crop focus recommendation per aspect ratio',
      'Quick framing prep for TikTok, Reels, YouTube, and Feed',
      'Never crops your project without approval',
    ],
    sampleLabelPl: 'Propozycje kadrowania AI',
    sampleLabelEn: 'AI reframe proposals',
  },
  ai_suggestions: {
    id: 'ai_suggestions',
    titlePl: 'AI Editing Suggestions',
    titleEn: 'AI Editing Suggestions',
    taglinePl: 'Lista konkretnych ulepszeń dla gotowego montażu przed publikacją.',
    taglineEn: 'Actionable pre-publish polish suggestions for your finished edit.',
    previewSummaryPl: 'Przejrzyj sugestie i samodzielnie decyduj, którą zaakceptować, a którą odrzucić.',
    previewSummaryEn: 'Review each suggestion and choose Accept or Reject individually.',
    unlocksPl: [
      'Ocena otwarcia, tempa, napisów, koloru i balansu dźwięku',
      'Każda propozycja powiązana z bezpieczną akcją w edytorze',
      'Pełna kontrola twórcy — zero automatycznego nadpisywania',
    ],
    unlocksEn: [
      'Checks covering hook, pacing, captions, color, and audio mix',
      'Each suggestion maps to a safe, reversible editor action',
      'Full creator control with zero automatic overwrites',
    ],
    sampleLabelPl: 'Sugestie dopracowania filmu',
    sampleLabelEn: 'Editing suggestions preview',
  },
};
