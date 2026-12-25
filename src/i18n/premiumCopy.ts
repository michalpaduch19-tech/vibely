import {
  AppLanguage,
  PremiumAccentColorId,
  PremiumAvatarFrameId,
  PremiumBadgeStyleId,
  PremiumDecorationId,
  PremiumPlanId,
  PremiumProfileBackgroundId,
  PremiumProfileStyleId,
  PremiumProfileThemeId,
  PremiumSubscriptionStatus,
} from '../types/vibe';

export interface PremiumCopy {
  badgeLabel: string;
  pageTitle: string;
  pageSubtitle: string;
  backToProfile: string;
  statusActive: string;
  statusCancelled: string;
  statusExpired: string;
  statusNone: string;
  daysLeftLabel: string;
  expiresAtLabel: string;
  startedAtLabel: string;
  tabs: {
    plans: string;
    gallery: string;
    customize: string;
    manage: string;
  };
  profileCard: {
    title: string;
    activeSubtitle: string;
    cancelledSubtitle: string;
    expiredSubtitle: string;
    inactiveSubtitle: string;
    manageCta: string;
    customizeCta: string;
    upgradeCta: string;
    menuLabel: string;
  };
  badgeModal: {
    title: string;
    subtitle: string;
    activeMemberDesc: string;
    perk1: string;
    perk2: string;
    perk3: string;
    openPremiumBtn: string;
    closeBtn: string;
  };
  featuresTitle: string;
  featuresSubtitle: string;
  features: Array<{
    title: string;
    desc: string;
  }>;
  comparison: {
    title: string;
    subtitle: string;
    freeColumnTitle: string;
    premiumColumnTitle: string;
    freeNote: string;
    rows: Array<{
      feature: string;
      free: string;
      premium: string;
    }>;
  };
  plansTitle: string;
  plansSubtitle: string;
  recommendedTag: string;
  saveTag: string;
  currentPlanTag: string;
  choosePlanBtn: string;
  autoRenewNote: string;
  planBenefits: string[];
  plans: Record<
    PremiumPlanId,
    {
      name: string;
      period: string;
      perMonthHint: string;
      desc: string;
    }
  >;
  trial: {
    bannerTag: string;
    title: string;
    subtitle: string;
    ctaBtn: string;
    activatingBtn: string;
    activatedToast: string;
    alreadyUsedLabel: string;
    activeNote: string;
    providerLabel: string;
    perMonthNote: string;
  };
  checkoutModal: {
    title: string;
    subtitle: string;
    selectedPlanLabel: string;
    totalPriceLabel: string;
    durationLabel: string;
    renewalLabel: string;
    renewalValue: string;
    cancelTermsLabel: string;
    cancelTermsValue: string;
    confirmCheckboxLabel: string;
    confirmProceedBtn: string;
    backBtn: string;
  };
  checkout: {
    subscribeBtn: string;
    renewBtn: string;
    processingBtn: string;
    paymentReadyTitle: string;
    paymentReadyDesc: string;
    notConfiguredTitle: string;
    notConfiguredDesc: string;
    notConfiguredEnvLabel: string;
    notConfiguredBtn: string;
    verifyingTitle: string;
    verifyingDesc: string;
    successToast: string;
    cancelledToast: string;
    errorToast: string;
  };
  gallery: {
    title: string;
    subtitle: string;
    premiumTag: string;
    activeTag: string;
    applyBtn: string;
    appliedToast: string;
    restoreDefaultBtn: string;
    restoredToast: string;
    adminCatalogTag: string;
    categories: {
      frames: string;
      backgrounds: string;
      colors: string;
      themes: string;
      badges: string;
      decorations: string;
    };
  };
  customize: {
    title: string;
    subtitle: string;
    previewLabel: string;
    lockedBannerTitle: string;
    lockedBannerDesc: string;
    lockedGoPlansBtn: string;
    saveBtn: string;
    savingBtn: string;
    savedToast: string;
    resetBtn: string;
    colorSection: string;
    customHexLabel: string;
    themeSection: string;
    frameSection: string;
    badgeSection: string;
    badgeToggleLabel: string;
    badgeToggleDesc: string;
    backgroundSection: string;
    customBgLabel: string;
    customBgHint: string;
    customBgUploadBtn: string;
    customBgClearBtn: string;
    styleSection: string;
    decorationSection: string;
    colors: Record<PremiumAccentColorId, string>;
    themes: Record<PremiumProfileThemeId, string>;
    frames: Record<PremiumAvatarFrameId, string>;
    backgrounds: Record<PremiumProfileBackgroundId, string>;
    decorations: Record<PremiumDecorationId, { label: string; desc: string }>;
    badgeStyles: Record<PremiumBadgeStyleId, { label: string; desc: string }>;
    styles: Record<
      PremiumProfileStyleId,
      {
        label: string;
        desc: string;
      }
    >;
  };
  manage: {
    title: string;
    subtitle: string;
    noSubTitle: string;
    noSubDesc: string;
    expiredTitle: string;
    expiredDesc: string;
    planLabel: string;
    statusLabel: string;
    autoRenewLabel: string;
    autoRenewOn: string;
    autoRenewOff: string;
    providerLabel: string;
    manageActionBtn: string;
    cancelBtn: string;
    cancelConfirmTitle: string;
    cancelConfirmDesc: string;
    cancelConfirmBtn: string;
    cancelledToast: string;
    unlockedFeaturesTitle: string;
    historyTitle: string;
    historyEmpty: string;
    historyPaid: string;
    historyRefunded: string;
    historyFailed: string;
    testGrantLabel: string;
  };
  emailNotifications: {
    title: string;
    subtitle: string;
    toggleLabel: string;
    toggleDesc: string;
    recipientLabel: string;
    gatewayReadyLabel: string;
    gatewayUnconfiguredLabel: string;
    gatewayUnconfiguredHint: string;
    testBtn: string;
    testSentToast: string;
    testSkippedToast: string;
    logsTitle: string;
    logsEmpty: string;
    statusSent: string;
    statusSkipped: string;
    statusFailed: string;
    events: Record<
      | 'purchase_success'
      | 'trial_started'
      | 'trial_ending_soon'
      | 'subscription_renewed'
      | 'subscription_cancelled'
      | 'payment_failed'
      | 'test_preview',
      string
    >;
  };
}

const PL_COPY: PremiumCopy = {
  badgeLabel: 'PREMIUM',
  pageTitle: 'Vibely Premium',
  pageSubtitle:
    'Złoto-czarna edycja profilu z animowanymi ramkami wokół zdjęcia, 15+ tłami i pełną personalizacją — 7 dni próbnych za darmo.',
  backToProfile: 'Wróć do ustawień',
  statusActive: 'Aktywne',
  statusCancelled: 'Wygasa po okresie',
  statusExpired: 'Wygasłe',
  statusNone: 'Brak planu',
  daysLeftLabel: 'Pozostało dni',
  expiresAtLabel: 'Ważne do',
  startedAtLabel: 'Aktywowano',
  tabs: {
    plans: 'Plany i oferta',
    gallery: 'Galeria Premium',
    customize: 'Personalizacja',
    manage: 'Moje Premium',
  },
  profileCard: {
    title: 'Vibely Premium',
    activeSubtitle: 'Animowana ramka wokół awatara oraz wybrane motywy są aktywne na Twoim profilu.',
    cancelledSubtitle: 'Autoodnawianie wyłączone — funkcje Premium działają do końca okresu.',
    expiredSubtitle: 'Twoja subskrypcja wygasła. Odnów plan, aby odblokować zapisany wygląd.',
    inactiveSubtitle: 'Wypróbuj 7 dni za darmo lub odblokuj motywy, 10+ ramek i 15+ teł od 0,50 zł.',
    manageCta: 'Moje Premium',
    customizeCta: 'Personalizuj',
    upgradeCta: 'Odblokuj od 0,50 zł',
    menuLabel: 'Vibely Premium',
  },
  badgeModal: {
    title: 'Członkostwo Vibely Premium',
    subtitle: 'Animowana ramka Premium wyróżnia aktywną edycję tego profilu.',
    activeMemberDesc:
      'Użytkownik korzysta ze spersonalizowanego wyglądu profilu, animowanej ramki awatara oraz ekskluzywnych motywów i teł.',
    perk1: 'Złote i animowane ramki awatara widoczne na profilu, w postach, rolkach i wiadomościach',
    perk2: 'Pełny dostęp do Galerii Premium: 10+ ramek, 15+ teł i kolorów HEX',
    perk3: 'Priorytetowe dekoracje profilu z zachowaniem ustawień po wygaśnięciu',
    openPremiumBtn: 'Otwórz Vibely Premium',
    closeBtn: 'Zamknij',
  },
  featuresTitle: 'Ekskluzywne możliwości Premium',
  featuresSubtitle: 'Wszystkie funkcje odblokowują się natychmiast po aktywacji 7-dniowego okresu próbnego lub weryfikacji płatności.',
  features: [
    {
      title: '9 kolorów profilu + własny HEX',
      desc: 'Zmień kolor akcentów profilu na Złoty, Niebieski, Fioletowy, Różowy, Czerwony, Zielony, Turkusowy, Czarny lub własny kod HEX.',
    },
    {
      title: '10+ animowanych ramek awatara',
      desc: 'Golden Glow, Diamond, Neon, Rainbow, Galaxy, Fire, Ice, Purple Light, Royal Gold i Minimal Silver z podglądem na żywo.',
    },
    {
      title: 'Elegancka ramka przy profilu',
      desc: 'Zamiast krzykliwych etykiet tekstowych Twoje zdjęcie profilowe otrzymuje ekskluzywną, animowaną ramkę w całym serwisie.',
    },
    {
      title: '15+ teł i własne tło profilu',
      desc: 'Galaxy, Golden Luxury, Aurora, Neon City, Minimal White, Blue Sky oraz możliwość wgrania własnego tła.',
    },
    {
      title: 'Ekskluzywne motywy i dekoracje',
      desc: 'Spójne kolekcje wyglądu z przyciskiem ZASTOSUJ i błyskawicznym powrotem do domyślnego stylu.',
    },
  ],
  comparison: {
    title: 'Darmowe konto vs Vibely Premium',
    subtitle: 'Wszystkie podstawowe funkcje społecznościowe pozostają w 100% bezpłatne dla każdego.',
    freeColumnTitle: 'Darmowe konto',
    premiumColumnTitle: 'Vibely Premium',
    freeNote: 'Publikowanie postów, rolek, czat i połączenia głosowe są zawsze darmowe.',
    rows: [
      {
        feature: 'Podstawowe funkcje społecznościowe',
        free: 'Pełny dostęp',
        premium: 'Pełny dostęp',
      },
      {
        feature: 'Kolorystyka profilu',
        free: 'Standardowa',
        premium: '9 kolorów + własny HEX',
      },
      {
        feature: 'Zdjęcie profilowe i ramki',
        free: 'Standardowy awatar',
        premium: '10+ animowanych ramek',
      },
      {
        feature: 'Tło profilu',
        free: 'Zwykłe tło',
        premium: '15+ teł + własny obraz',
      },
      {
        feature: 'Wyróżnienie przy profilu',
        free: 'Brak ramki',
        premium: 'Animowana ramka w całym serwisie',
      },
      {
        feature: 'Motywy, dekoracje i przyszłe dodatki',
        free: 'Podstawowy układ',
        premium: 'Pełna galeria Premium',
      },
    ],
  },
  plansTitle: 'Wybierz plan subskrypcji',
  plansSubtitle: 'Nowe ceny w PLN + 7 dni próbnych dla nowych kont. Płatność wymaga wyraźnego potwierdzenia przed przekierowaniem.',
  recommendedTag: 'Korzystna oferta • Polecany',
  saveTag: 'Oszczędzasz {percent}%',
  currentPlanTag: 'Twój aktywny plan',
  choosePlanBtn: 'WYBIERZ PLAN',
  autoRenewNote: 'Automatyczne odnawianie cykliczne (możesz wyłączyć jednym kliknięciem)',
  planBenefits: [
    '7 dni próbnych na start bez zobowiązań',
    'Wszystkie 10+ animowanych ramek awatara',
    '15+ ekskluzywnych teł + własne tło profilu',
    '9 kolorów profilu, własny HEX i dekoracje',
  ],
  plans: {
    monthly: {
      name: 'PREMIUM MONTHLY',
      period: 'Dostęp na 30 dni',
      perMonthHint: '0,50 zł / 30 dni',
      desc: 'Elastyczny plan miesięczny odblokowujący cały system personalizacji Premium za jedyne 50 groszy.',
    },
    quarterly: {
      name: 'PREMIUM QUARTERLY',
      period: 'Dostęp na 3 miesiące',
      perMonthHint: '7,00 zł / mies.',
      desc: 'Pakiet na 90 dni z wygodnym rozliczeniem raz na kwartał.',
    },
    yearly: {
      name: 'PREMIUM YEARLY',
      period: 'Dostęp na 12 miesięcy',
      perMonthHint: '6,67 zł / mies.',
      desc: 'Jedna płatność na cały rok i pełny dostęp do Złotej Edycji.',
    },
  },
  trial: {
    bannerTag: '7 DNI PRÓBNYCH · 0,00 ZŁ',
    title: 'Wypróbuj Vibely Premium za darmo przez 7 dni',
    subtitle:
      'Odblokuj wszystkie animowane ramki wokół awatara, 15+ teł, kolory HEX i motywy natychmiast. Po 7 dniach funkcje wygasną automatycznie bez żadnych opłat.',
    ctaBtn: 'Rozpocznij 7 dni próbnych (0 zł)',
    activatingBtn: 'Aktywowanie okresu próbnego...',
    activatedToast: '7-dniowy okres próbny Vibely Premium został aktywowany!',
    alreadyUsedLabel: '7-dniowy okres próbny został już wykorzystany na tym koncie',
    activeNote: 'Korzystasz obecnie z 7-dniowego okresu próbnego (bez automatycznej płatności).',
    providerLabel: '7-dniowy okres próbny (0 zł)',
    perMonthNote: 'Wszystkie płatne plany zawierają także 7 dni próbnych w Stripe dla nowych kont.',
  },
  checkoutModal: {
    title: 'Potwierdzenie zakupu subskrypcji',
    subtitle: 'Sprawdź warunki wybranego planu przed przejściem do bezpiecznej płatności Stripe.',
    selectedPlanLabel: 'Wybrany plan',
    totalPriceLabel: 'Cena całkowita',
    durationLabel: 'Okres obowiązywania',
    renewalLabel: 'Automatyczne odnowienie',
    renewalValue: 'Tak — odnawia się automatycznie po zakończeniu okresu do czasu anulowania.',
    cancelTermsLabel: 'Warunki anulowania',
    cancelTermsValue:
      'Możesz anulować subskrypcję w dowolnym momencie w panelu Moje Premium. Dostęp pozostaje aktywny do końca opłaconego okresu.',
    confirmCheckboxLabel:
      'Zapoznałem(-am) się z ceną całkowitą, okresem obowiązywania i warunkami odnowienia oraz potwierdzam chęć zakupu.',
    confirmProceedBtn: 'Potwierdzam i przechodzę do płatności',
    backBtn: 'Wróć',
  },
  checkout: {
    subscribeBtn: 'WYBIERZ PLAN',
    renewBtn: 'Odnów lub zmień plan',
    processingBtn: 'Tworzenie bezpiecznej sesji...',
    paymentReadyTitle: 'Bezpieczna bramka Stripe aktywna',
    paymentReadyDesc:
      'Po potwierdzeniu szczegółów zostaniesz przekierowany na szyfrowaną stronę płatności Stripe.',
    notConfiguredTitle: 'System płatności nie jest jeszcze skonfigurowany',
    notConfiguredDesc:
      'Zakupy nie są symulowane bez skonfigurowanego operatora Stripe. Po dodaniu kluczy serwera Stripe płatność i webhook automatycznie odblokują Premium.',
    notConfiguredEnvLabel: 'Wymagane zmienne środowiskowe serwera:',
    notConfiguredBtn: 'Płatności wymagają konfiguracji Stripe',
    verifyingTitle: 'Weryfikujemy Twoją płatność...',
    verifyingDesc: 'Potwierdzamy status sesji w Stripe i zapisujemy uprawnienia w bazie danych.',
    successToast: 'Gratulacje! Vibely Premium zostało aktywowane na Twoim koncie.',
    cancelledToast: 'Płatność została anulowana — żadna kwota nie została pobrana.',
    errorToast: 'Nie udało się rozpocząć lub zweryfikować płatności.',
  },
  gallery: {
    title: 'Galeria Premium',
    subtitle: 'Przeglądaj wszystkie 6 kategorii, testuj podgląd i kliknij ZASTOSUJ na wybranym elemencie.',
    premiumTag: 'PREMIUM',
    activeTag: 'Aktywny',
    applyBtn: 'ZASTOSUJ',
    appliedToast: 'Zastosowano element Premium na Twoim profilu.',
    restoreDefaultBtn: 'Przywróć domyślny wygląd',
    restoredToast: 'Przywrócono domyślny wygląd profilu.',
    adminCatalogTag: 'Nowość z katalogu',
    categories: {
      frames: '1. Ramki profilowe',
      backgrounds: '2. Tła profilu',
      colors: '3. Kolory profilu',
      themes: '4. Motywy',
      badges: '5. Odznaki',
      decorations: '6. Dodatkowe dekoracje',
    },
  },
  customize: {
    title: 'Personalizacja profilu Premium',
    subtitle: 'Konfiguruj kolory, własny HEX, animowane ramki, 15+ teł, motywy i dekoracje z podglądem na żywo.',
    previewLabel: 'Podgląd profilu na żywo',
    lockedBannerTitle: 'Funkcje Premium są obecnie zablokowane',
    lockedBannerDesc:
      'Twoje zapisane ustawienia są bezpiecznie przechowywane w bazie. Aktywuj lub odnów plan, aby odblokować efekty na profilu.',
    lockedGoPlansBtn: 'Zobacz plany Premium',
    saveBtn: 'Zapisz ustawienia profilu',
    savingBtn: 'Zapisywanie...',
    savedToast: 'Personalizacja Premium została zapisana.',
    resetBtn: 'Przywróć domyślny',
    colorSection: 'A. Kolory profilu (8 kolorów + własny HEX)',
    customHexLabel: 'Własny kolor HEX (#RRGGBB)',
    themeSection: 'B. Ekskluzywne motywy',
    frameSection: 'C. Animowane ramki zdjęcia profilowego (10+ wzorów)',
    badgeSection: 'D. Odznaka diamentowa PREMIUM',
    badgeToggleLabel: 'Wyświetlaj złotą odznakę diamentu obok nazwy',
    badgeToggleDesc: 'Widoczna na profilu, postach, rolkach i komentarzach. Kliknięcie pokazuje status.',
    backgroundSection: 'E. Tła profilu (15+ wariantów + własne tło)',
    customBgLabel: 'Własne tło profilu (obraz lub URL HTTPS)',
    customBgHint: 'Wgraj grafikę z urządzenia lub wklej link HTTPS, aby użyć własnego tła.',
    customBgUploadBtn: 'Wgraj obraz tła',
    customBgClearBtn: 'Usuń własny obraz',
    styleSection: 'F. Układ wizytówki profilu',
    decorationSection: 'G. Dodatkowe dekoracje profilu',
    colors: {
      gold: 'Złoty',
      blue: 'Niebieski',
      purple: 'Fioletowy',
      pink: 'Różowy',
      red: 'Czerwony',
      green: 'Zielony',
      turquoise: 'Turkusowy',
      black: 'Czarny',
      custom: 'Własny HEX',
    },
    themes: {
      default: 'Domyślny wygląd',
      'royal-gold': 'Królewskie Złoto',
      'golden-monarch': 'Złoty Monarcha',
      'diamond-obsidian': 'Diamentowy Obsydian',
      'obsidian-amber': 'Bursztyn Obsydianu',
      'imperial-rose': 'Różowe Złoto',
      'emerald-sovereign': 'Szmaragdowy Suweren',
      'sapphire-noir': 'Szafirowy Noir',
      'amethyst-velvet': 'Aksamitny Ametyst',
      'aurora-prism': 'Pryzmat Zorzy',
      'cyber-gold': 'Cyber Złoto',
      'crimson-velvet': 'Karmazynowy Aksamit',
    },
    frames: {
      none: 'Brak ramki',
      'golden-glow': 'Golden Glow',
      diamond: 'Diamond',
      neon: 'Neon',
      rainbow: 'Rainbow',
      galaxy: 'Galaxy',
      fire: 'Fire',
      ice: 'Ice',
      'purple-light': 'Purple Light',
      'royal-gold': 'Royal Gold',
      'minimal-silver': 'Minimal Silver',
      'gold-orbit': 'Złota Orbita (klasyczna)',
      'solar-pulse': 'Słoneczny Puls',
      'prismatic-crown': 'Pryzmatyczna Korona',
      'obsidian-spark': 'Obsydianowa Iskra',
      'emerald-luxe': 'Szmaragdowe Luxe',
    },
    backgrounds: {
      default: 'Domyślne',
      galaxy: 'Galaxy',
      'golden-luxury': 'Golden Luxury',
      'dark-mode': 'Dark Mode',
      ocean: 'Ocean',
      sunset: 'Sunset',
      'purple-dream': 'Purple Dream',
      'neon-city': 'Neon City',
      'minimal-white': 'Minimal White',
      'black-gold': 'Black Gold',
      aurora: 'Aurora',
      'pink-clouds': 'Pink Clouds',
      'blue-sky': 'Blue Sky',
      diamond: 'Diamond',
      abstract: 'Abstract',
      custom: 'Custom Background',
      'obsidian-velvet': 'Obsydianowy Aksamit',
      'gilded-aurora': 'Złota Zorza',
      'champagne-grid': 'Szampańska Siatka',
      'starlight-onyx': 'Gwiezdny Onyks',
      'imperial-silk': 'Cesarski Jedwab',
    },
    decorations: {
      none: { label: 'Brak dekoracji', desc: 'Czysta powierzchnia karty profilu.' },
      'gold-aura': { label: 'Złota Aura', desc: 'Subtelna poświata wokół nagłówka profilu.' },
      'corner-filigree': { label: 'Złote Narożniki', desc: 'Jubilerskie wykończenie rogów wizytówki.' },
      'diamond-shimmer': { label: 'Diamentowy Połysk', desc: 'Delikatny refleks świetlny diamentu.' },
      'crown-ribbon': { label: 'Królewska Wstęga', desc: 'Ekskluzywna linia i sygnatura Premium.' },
    },
    badgeStyles: {
      'diamond-gold': { label: 'Złoty Diament', desc: 'Klasyczna diamentowa odznaka #FFD700.' },
      'royal-crown': { label: 'Królewski Diament', desc: 'Podwójny złoto-czarny emblemat Premium.' },
      'obsidian-gem': { label: 'Obsydian & Złoto', desc: 'Czarna baza #101010 ze złotym szlifem.' },
    },
    styles: {
      classic: {
        label: 'Klasyczny Złoty',
        desc: 'Przejrzysta wizytówka z delikatnym obramowaniem Premium.',
      },
      'obsidian-editorial': {
        label: 'Obsidian Editorial',
        desc: 'Nowoczesny styl magazynowy z wyraźną hierarchią statystyk.',
      },
      'gilded-showcase': {
        label: 'Złota Galeria',
        desc: 'Kafelki statystyk w indywidualnych złotych obramowaniach.',
      },
      'monarch-atelier': {
        label: 'Monarch Atelier',
        desc: 'Podwójna złota ramka i prestiżowy nagłówek profilu.',
      },
    },
  },
  manage: {
    title: 'Moje Premium',
    subtitle: 'Status Twojej subskrypcji, odblokowane funkcje, zarządzanie odnawianiem i historia transakcji.',
    noSubTitle: 'Nie masz jeszcze aktywnego Vibely Premium',
    noSubDesc:
      'Aktywuj 7 dni próbnych za darmo lub wybierz plan od 0,50 zł miesięcznie, aby odblokować animowane ramki, 15+ teł i kolory HEX.',
    expiredTitle: 'Twoja subskrypcja Premium wygasła',
    expiredDesc:
      'Funkcje Premium zostały zablokowane, ale Twoje zapisane motywy i personalizacja czekają na odnowienie planu.',
    planLabel: 'Aktywny pakiet',
    statusLabel: 'Status subskrypcji',
    autoRenewLabel: 'Odnowienie',
    autoRenewOn: 'Automatyczne odnawianie aktywne',
    autoRenewOff: 'Wyłączone (wygasa po okresie)',
    providerLabel: 'Operator płatności',
    manageActionBtn: 'ZARZĄDZAJ SUBSKRYPCJĄ',
    cancelBtn: 'ANULUJ SUBSKRYPCJĘ',
    cancelConfirmTitle: 'Potwierdzić anulowanie subskrypcji?',
    cancelConfirmDesc:
      'Zachowasz dostęp do wszystkich funkcji Vibely Premium do końca bieżącego okresu rozliczeniowego. Twoje ustawienia pozostaną zapisane na koncie.',
    cancelConfirmBtn: 'Tak, anuluj odnawianie',
    cancelledToast: 'Odnowienie subskrypcji zostało anulowane.',
    unlockedFeaturesTitle: 'Odblokowane funkcje na Twoim koncie',
    historyTitle: 'Historia transakcji',
    historyEmpty: 'Brak zarejestrowanych transakcji dla tego konta.',
    historyPaid: 'Opłacono',
    historyRefunded: 'Zwrócono',
    historyFailed: 'Nieudana',
    testGrantLabel: 'Dostęp testowy (Administrator)',
  },
  emailNotifications: {
    title: 'Powiadomienia e-mail Premium',
    subtitle:
      'Automatyczne potwierdzenia po udanym zakupie, starcie okresu próbnego oraz przypomnienie na 3 dni przed końcem triala.',
    toggleLabel: 'Wysyłaj powiadomienia e-mail o subskrypcji',
    toggleDesc:
      'Obejmuje potwierdzenia zakupu, rozpoczęcie 7-dniowego okresu próbnego, odnowienia i przypomnienia o zbliżającym się końcu triala.',
    recipientLabel: 'Adres odbiorcy',
    gatewayReadyLabel: 'Bramka e-mail gotowa',
    gatewayUnconfiguredLabel: 'Bramka e-mail nieskonfigurowana',
    gatewayUnconfiguredHint:
      'Aby wysyłać prawdziwe wiadomości na skrzynki użytkowników, dodaj RESEND_API_KEY lub dane SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) oraz EMAIL_FROM w zmiennych serwera.',
    testBtn: 'Wyślij testowy e-mail',
    testSentToast: 'Testowa wiadomość e-mail została wysłana na Twój adres.',
    testSkippedToast:
      'Zapisano w dzienniku testowym — wysyłka sieciowa czeka na konfigurację RESEND_API_KEY lub SMTP na serwerze.',
    logsTitle: 'Historia powiadomień e-mail',
    logsEmpty: 'Brak zarejestrowanych wiadomości e-mail dla tego konta.',
    statusSent: 'Wysłano',
    statusSkipped: 'Oczekuje na SMTP/Resend',
    statusFailed: 'Błąd wysyłki',
    events: {
      purchase_success: 'Potwierdzenie zakupu',
      trial_started: 'Start 7-dniowego triala',
      trial_ending_soon: 'Koniec okresu próbnego',
      subscription_renewed: 'Odnowienie planu',
      subscription_cancelled: 'Anulowanie odnawiania',
      payment_failed: 'Błąd płatności',
      test_preview: 'Wiadomość testowa',
    },
  },
};

const EN_COPY: PremiumCopy = {
  badgeLabel: 'PREMIUM',
  pageTitle: 'Vibely Premium',
  pageSubtitle:
    'Gold-and-black profile edition with animated avatar frames, 15+ backgrounds, and full personalization — includes a 7-day free trial.',
  backToProfile: 'Back to settings',
  statusActive: 'Active',
  statusCancelled: 'Ends at period end',
  statusExpired: 'Expired',
  statusNone: 'No active plan',
  daysLeftLabel: 'Days remaining',
  expiresAtLabel: 'Valid until',
  startedAtLabel: 'Activated on',
  tabs: {
    plans: 'Plans & Benefits',
    gallery: 'Premium Gallery',
    customize: 'Personalize',
    manage: 'My Premium',
  },
  profileCard: {
    title: 'Vibely Premium',
    activeSubtitle: 'Animated avatar frame and custom themes are active on your profile.',
    cancelledSubtitle: 'Auto-renewal off — Premium features remain active until period end.',
    expiredSubtitle: 'Your subscription expired. Renew to restore your saved Premium look.',
    inactiveSubtitle: 'Start a free 7-day trial or unlock themes, 10+ animated frames, and 15+ backgrounds from 0,50 zł.',
    manageCta: 'My Premium',
    customizeCta: 'Customize',
    upgradeCta: 'Unlock from 0,50 zł',
    menuLabel: 'Vibely Premium',
  },
  badgeModal: {
    title: 'Vibely Premium Membership',
    subtitle: 'The animated Premium frame highlights an active Premium profile edition.',
    activeMemberDesc:
      'This creator uses custom Premium profile colors, an animated avatar frame, and exclusive backdrops.',
    perk1: 'Animated avatar frames across profiles, posts, clips, and messages',
    perk2: 'Full access to Premium Gallery: 10+ frames, 15+ backgrounds, custom HEX colors',
    perk3: 'Customizations stay safely saved even if subscription pauses',
    openPremiumBtn: 'Explore Vibely Premium',
    closeBtn: 'Close',
  },
  featuresTitle: 'Exclusive Premium features',
  featuresSubtitle: 'Everything unlocks automatically once you start your 7-day trial or complete payment.',
  features: [
    {
      title: '9 Profile Colors + Custom HEX',
      desc: 'Style decorative profile accents with Gold, Blue, Purple, Pink, Red, Green, Turquoise, Black, or any custom HEX code.',
    },
    {
      title: '10+ Animated Avatar Frames',
      desc: 'Golden Glow, Diamond, Neon, Rainbow, Galaxy, Fire, Ice, Purple Light, Royal Gold, and Minimal Silver.',
    },
    {
      title: 'Clean Frame-Only Profile Look',
      desc: 'No cluttered text pills beside names — your profile avatar shines with an animated frame site-wide.',
    },
    {
      title: '15+ Backgrounds & Custom Upload',
      desc: 'Galaxy, Golden Luxury, Aurora, Neon City, Minimal White, Blue Sky, or upload your own backdrop.',
    },
    {
      title: 'Exclusive Themes & Decorations',
      desc: 'Curated bundles with live preview, one-tap apply, and instant reset to default.',
    },
  ],
  comparison: {
    title: 'Free Account vs Vibely Premium',
    subtitle: 'Core social features remain free forever — Premium adds expressive luxury personalization.',
    freeColumnTitle: 'Free Account',
    premiumColumnTitle: 'Vibely Premium',
    freeNote: 'Posting, Clips, Moments, Messaging, and Voice Calls are free for everyone.',
    rows: [
      {
        feature: 'Core social features',
        free: 'Full access',
        premium: 'Full access',
      },
      {
        feature: 'Profile colors',
        free: 'Standard accent',
        premium: '9 presets + Custom HEX',
      },
      {
        feature: 'Avatar frame',
        free: 'Standard avatar',
        premium: '10+ animated frames',
      },
      {
        feature: 'Profile background',
        free: 'Standard canvas',
        premium: '15+ backdrops + Custom upload',
      },
      {
        feature: 'Profile highlight',
        free: 'No frame',
        premium: 'Animated avatar frame site-wide',
      },
      {
        feature: 'Themes, decorations & future perks',
        free: 'Default layout',
        premium: 'Full Premium Gallery',
      },
    ],
  },
  plansTitle: 'Choose your subscription plan',
  plansSubtitle: 'Updated PLN pricing + 7-day free trial for eligible accounts. Nothing is charged without confirmation.',
  recommendedTag: 'Best Value • Recommended',
  saveTag: 'Save {percent}%',
  currentPlanTag: 'Active Plan',
  choosePlanBtn: 'CHOOSE PLAN',
  autoRenewNote: 'Automatic renewal enabled (cancel anytime in one click)',
  planBenefits: [
    '7-day free trial to try everything risk-free',
    'All 10+ animated avatar frames',
    '15+ exclusive backgrounds + custom upload',
    '9 profile colors, custom HEX & decorations',
  ],
  plans: {
    monthly: {
      name: 'PREMIUM MONTHLY',
      period: '30 days access',
      perMonthHint: '0,50 zł / 30 days',
      desc: 'Flexible monthly plan unlocking the full Premium suite for just 0,50 zł.',
    },
    quarterly: {
      name: 'PREMIUM QUARTERLY',
      period: '3 months access',
      perMonthHint: '7,00 zł / mo',
      desc: '90-day bundle with convenient quarterly billing.',
    },
    yearly: {
      name: 'PREMIUM YEARLY',
      period: '12 months access',
      perMonthHint: '6,67 zł / mo',
      desc: 'One annual charge for uninterrupted Gold Edition access all year.',
    },
  },
  trial: {
    bannerTag: '7-DAY FREE TRIAL · 0,00 ZŁ',
    title: 'Try Vibely Premium free for 7 days',
    subtitle:
      'Unlock animated avatar frames, 15+ backgrounds, HEX colors, and exclusive themes immediately. Ends automatically after 7 days with zero hidden charges.',
    ctaBtn: 'Start 7-day free trial (0 zł)',
    activatingBtn: 'Activating free trial...',
    activatedToast: 'Your 7-day Vibely Premium free trial is now active!',
    alreadyUsedLabel: '7-day free trial already used on this account',
    activeNote: 'You are currently on the 7-day free trial (no automatic billing).',
    providerLabel: '7-day free trial (0 zł)',
    perMonthNote: 'Paid Stripe subscriptions also include a 7-day trial period for eligible accounts.',
  },
  checkoutModal: {
    title: 'Confirm Subscription Purchase',
    subtitle: 'Review your plan pricing and renewal terms before proceeding to Stripe checkout.',
    selectedPlanLabel: 'Selected plan',
    totalPriceLabel: 'Total price',
    durationLabel: 'Duration',
    renewalLabel: 'Auto-renewal',
    renewalValue: 'Yes — renews automatically at period end until cancelled.',
    cancelTermsLabel: 'Cancellation terms',
    cancelTermsValue:
      'Cancel anytime from My Premium. You retain access until the end of the paid billing cycle.',
    confirmCheckboxLabel:
      'I have reviewed the total price, duration, and renewal terms and confirm my purchase.',
    confirmProceedBtn: 'Confirm & Proceed to Checkout',
    backBtn: 'Back',
  },
  checkout: {
    subscribeBtn: 'CHOOSE PLAN',
    renewBtn: 'Renew or Change Plan',
    processingBtn: 'Creating secure checkout...',
    paymentReadyTitle: 'Stripe secure checkout ready',
    paymentReadyDesc:
      'After confirming details, you will be redirected to Stripe to complete payment safely.',
    notConfiguredTitle: 'Payments are not configured yet',
    notConfiguredDesc:
      'Purchases are never faked when Stripe keys are absent. Configure server Stripe credentials to enable live verification and webhook unlocking.',
    notConfiguredEnvLabel: 'Required server environment variables:',
    notConfiguredBtn: 'Stripe setup required for payments',
    verifyingTitle: 'Verifying your payment...',
    verifyingDesc: 'Confirming Stripe session and unlocking Premium features in the database.',
    successToast: 'Congratulations! Vibely Premium is now active on your account!',
    cancelledToast: 'Checkout cancelled — no payment was charged.',
    errorToast: 'Could not start or verify payment.',
  },
  gallery: {
    title: 'Premium Gallery',
    subtitle: 'Explore all 6 categories, preview designs, and click APPLY on any item.',
    premiumTag: 'PREMIUM',
    activeTag: 'Active',
    applyBtn: 'APPLY',
    appliedToast: 'Premium item applied to your profile.',
    restoreDefaultBtn: 'Restore Default Look',
    restoredToast: 'Default profile appearance restored.',
    adminCatalogTag: 'Featured Release',
    categories: {
      frames: '1. Avatar Frames',
      backgrounds: '2. Profile Backgrounds',
      colors: '3. Profile Colors',
      themes: '4. Themes',
      badges: '5. Badges',
      decorations: '6. Extra Decorations',
    },
  },
  customize: {
    title: 'Premium Profile Studio',
    subtitle: 'Configure colors, custom HEX, animated frames, 15+ backgrounds, themes, and decorations with live preview.',
    previewLabel: 'Live profile preview',
    lockedBannerTitle: 'Premium features are currently locked',
    lockedBannerDesc:
      'Your saved profile styling stays safely stored. Activate or renew a plan to unlock live effects.',
    lockedGoPlansBtn: 'View Premium plans',
    saveBtn: 'Save Profile Settings',
    savingBtn: 'Saving...',
    savedToast: 'Premium profile style saved.',
    resetBtn: 'Reset to default',
    colorSection: 'A. Profile Colors (8 presets + Custom HEX)',
    customHexLabel: 'Custom HEX Color (#RRGGBB)',
    themeSection: 'B. Exclusive Themes',
    frameSection: 'C. Animated Avatar Frames (10+ styles)',
    badgeSection: 'D. Gold Diamond PREMIUM Badge',
    badgeToggleLabel: 'Display gold diamond badge next to display name',
    badgeToggleDesc: 'Shown on profiles, posts, clips, and comments. Clicking opens membership info.',
    backgroundSection: 'E. Profile Backgrounds (15+ presets + Custom)',
    customBgLabel: 'Custom Background (Image upload or HTTPS URL)',
    customBgHint: 'Upload an image from your device or paste an HTTPS link.',
    customBgUploadBtn: 'Upload Background Image',
    customBgClearBtn: 'Clear Custom Image',
    styleSection: 'F. Exclusive Profile Layout',
    decorationSection: 'G. Extra Profile Decorations',
    colors: {
      gold: 'Gold',
      blue: 'Blue',
      purple: 'Purple',
      pink: 'Pink',
      red: 'Red',
      green: 'Green',
      turquoise: 'Turquoise',
      black: 'Black',
      custom: 'Custom HEX',
    },
    themes: {
      default: 'Default Appearance',
      'royal-gold': 'Royal Gold',
      'golden-monarch': 'Golden Monarch',
      'diamond-obsidian': 'Diamond Obsidian',
      'obsidian-amber': 'Obsidian Amber',
      'imperial-rose': 'Imperial Rose',
      'emerald-sovereign': 'Emerald Sovereign',
      'sapphire-noir': 'Sapphire Noir',
      'amethyst-velvet': 'Amethyst Velvet',
      'aurora-prism': 'Aurora Prism',
      'cyber-gold': 'Cyber Gold',
      'crimson-velvet': 'Crimson Velvet',
    },
    frames: {
      none: 'No frame',
      'golden-glow': 'Golden Glow',
      diamond: 'Diamond',
      neon: 'Neon',
      rainbow: 'Rainbow',
      galaxy: 'Galaxy',
      fire: 'Fire',
      ice: 'Ice',
      'purple-light': 'Purple Light',
      'royal-gold': 'Royal Gold',
      'minimal-silver': 'Minimal Silver',
      'gold-orbit': 'Gold Orbit',
      'solar-pulse': 'Solar Pulse',
      'prismatic-crown': 'Prismatic Crown',
      'obsidian-spark': 'Obsidian Spark',
      'emerald-luxe': 'Emerald Luxe',
    },
    backgrounds: {
      default: 'Default',
      galaxy: 'Galaxy',
      'golden-luxury': 'Golden Luxury',
      'dark-mode': 'Dark Mode',
      ocean: 'Ocean',
      sunset: 'Sunset',
      'purple-dream': 'Purple Dream',
      'neon-city': 'Neon City',
      'minimal-white': 'Minimal White',
      'black-gold': 'Black Gold',
      aurora: 'Aurora',
      'pink-clouds': 'Pink Clouds',
      'blue-sky': 'Blue Sky',
      diamond: 'Diamond',
      abstract: 'Abstract',
      custom: 'Custom Background',
      'obsidian-velvet': 'Obsidian Velvet',
      'gilded-aurora': 'Gilded Aurora',
      'champagne-grid': 'Champagne Grid',
      'starlight-onyx': 'Starlight Onyx',
      'imperial-silk': 'Imperial Silk',
    },
    decorations: {
      none: { label: 'None', desc: 'Clean unadorned card surface.' },
      'gold-aura': { label: 'Gold Aura', desc: 'Subtle ambient golden glow behind header.' },
      'corner-filigree': { label: 'Corner Filigree', desc: 'Precision metallic corner accents.' },
      'diamond-shimmer': { label: 'Diamond Shimmer', desc: 'Luminous diamond edge highlights.' },
      'crown-ribbon': { label: 'Royal Ribbon', desc: 'Signature top metallic border line.' },
    },
    badgeStyles: {
      'diamond-gold': { label: 'Gold Diamond', desc: 'Iconic #FFD700 diamond insignia.' },
      'royal-crown': { label: 'Royal Crown Gem', desc: 'Double gold-and-obsidian crest.' },
      'obsidian-gem': { label: 'Obsidian & Gold', desc: 'Deep #101010 pill with #FFD700 cut.' },
    },
    styles: {
      classic: {
        label: 'Classic Gold',
        desc: 'Clean profile card with a subtle gold edge accent.',
      },
      'obsidian-editorial': {
        label: 'Obsidian Editorial',
        desc: 'Editorial magazine framing with refined stats hierarchy.',
      },
      'gilded-showcase': {
        label: 'Gilded Showcase',
        desc: 'Stat tiles highlighted in individual obsidian-gold plaques.',
      },
      'monarch-atelier': {
        label: 'Monarch Atelier',
        desc: 'Signature luxury double-border presentation and crown banner.',
      },
    },
  },
  manage: {
    title: 'My Premium',
    subtitle: 'Subscription status, unlocked features, renewal controls, and transaction history.',
    noSubTitle: 'No active Vibely Premium subscription',
    noSubDesc:
      'Start a 7-day free trial or choose a plan starting at 0,50 zł/month to unlock animated frames, 15+ backgrounds, and HEX colors.',
    expiredTitle: 'Your Premium subscription has expired',
    expiredDesc:
      'Premium perks are locked right now, while your saved theme and profile styling remain stored until you renew.',
    planLabel: 'Active plan',
    statusLabel: 'Status',
    autoRenewLabel: 'Renewal',
    autoRenewOn: 'Auto-renewal enabled',
    autoRenewOff: 'Off (ends at period end)',
    providerLabel: 'Payment provider',
    manageActionBtn: 'MANAGE SUBSCRIPTION',
    cancelBtn: 'CANCEL SUBSCRIPTION',
    cancelConfirmTitle: 'Cancel subscription renewal?',
    cancelConfirmDesc:
      'You will keep all Vibely Premium features until the end of your current billing period and your settings remain preserved.',
    cancelConfirmBtn: 'Confirm cancellation',
    cancelledToast: 'Subscription auto-renewal has been cancelled.',
    unlockedFeaturesTitle: 'Unlocked Features',
    historyTitle: 'Transaction History',
    historyEmpty: 'No verified payments recorded yet.',
    historyPaid: 'Paid',
    historyRefunded: 'Refunded',
    historyFailed: 'Failed',
    testGrantLabel: 'Test Access (Admin Grant)',
  },
  emailNotifications: {
    title: 'Premium Email Notifications',
    subtitle:
      'Automatic receipts after successful purchases, 7-day trial activation, and reminders 3 days before trial expiration.',
    toggleLabel: 'Send Premium subscription emails',
    toggleDesc:
      'Covers purchase confirmations, 7-day free trial activation, renewals, and trial-ending reminders.',
    recipientLabel: 'Recipient address',
    gatewayReadyLabel: 'Email gateway ready',
    gatewayUnconfiguredLabel: 'Email gateway not configured',
    gatewayUnconfiguredHint:
      'To deliver real emails to subscriber inboxes, configure RESEND_API_KEY or SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) and EMAIL_FROM on the server.',
    testBtn: 'Send Test Email',
    testSentToast: 'Test email was sent to your account address.',
    testSkippedToast:
      'Logged in delivery history — live sending awaits server RESEND_API_KEY or SMTP configuration.',
    logsTitle: 'Email Delivery History',
    logsEmpty: 'No Premium email notifications logged yet.',
    statusSent: 'Sent',
    statusSkipped: 'Awaiting SMTP/Resend',
    statusFailed: 'Failed',
    events: {
      purchase_success: 'Purchase confirmation',
      trial_started: '7-day trial started',
      trial_ending_soon: 'Trial ending reminder',
      subscription_renewed: 'Subscription renewed',
      subscription_cancelled: 'Renewal cancelled',
      payment_failed: 'Payment failed alert',
      test_preview: 'Test email',
    },
  },
};

export function getPremiumCopy(language: AppLanguage): PremiumCopy {
  if (language === 'pl') return PL_COPY;
  return EN_COPY;
}

export function getPremiumStatusLabel(
  copy: PremiumCopy,
  status?: PremiumSubscriptionStatus | null,
  active?: boolean
): string {
  if (status === 'active' && active) return copy.statusActive;
  if (status === 'cancelled' && active) return copy.statusCancelled;
  if (status === 'expired' || ((status === 'active' || status === 'cancelled') && !active)) {
    return copy.statusExpired;
  }
  return copy.statusNone;
}

