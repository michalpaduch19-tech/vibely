import { AppLanguage } from '../types/vibe';

export type InfoDocId =
  | 'privacy'
  | 'terms'
  | 'guidelines'
  | 'about'
  | 'safety'
  | 'data-policy'
  | 'copyright';

export const INFO_DOC_IDS: InfoDocId[] = [
  'privacy',
  'terms',
  'guidelines',
  'about',
  'safety',
  'data-policy',
  'copyright',
];

export const INFO_DOC_PATHS: Record<InfoDocId, string> = {
  privacy: '/privacy',
  terms: '/terms',
  guidelines: '/guidelines',
  about: '/about',
  safety: '/safety-info',
  'data-policy': '/data-policy',
  copyright: '/copyright',
};

export function resolveInfoDocFromPath(pathname: string): InfoDocId | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  switch (normalized) {
    case '/info':
      return 'about';
    case '/privacy':
    case '/info/privacy':
      return 'privacy';
    case '/terms':
    case '/info/terms':
      return 'terms';
    case '/guidelines':
    case '/info/guidelines':
      return 'guidelines';
    case '/about':
    case '/info/about':
      return 'about';
    case '/safety-info':
    case '/info/safety':
      return 'safety';
    case '/data-policy':
    case '/info/data-policy':
      return 'data-policy';
    case '/copyright':
    case '/info/copyright':
      return 'copyright';
    default:
      return null;
  }
}

export interface InfoSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: {
    title: string;
    body: string;
    tone?: 'neutral' | 'caution';
  };
  facts?: {
    label: string;
    value: string;
  }[];
}

export interface InfoDocumentContent {
  id: InfoDocId;
  kicker: string;
  title: string;
  lead: string;
  reviewScope: string;
  sections: InfoSection[];
}

const PL_DOCS: Record<InfoDocId, InfoDocumentContent> = {
  privacy: {
    id: 'privacy',
    kicker: 'Dokument 01 · Prywatność i ochrona danych',
    title: 'Polityka prywatności Vibely',
    lead: 'Wyjaśnia wprost, jakie dane są przetwarzane podczas korzystania z Vibely, jak działa warstwa Firebase, co pozostaje prywatne, a w jaki sposób samodzielnie zarządzasz swoimi informacjami lub usuwasz konto.',
    reviewScope:
      'Szkic do profesjonalnej weryfikacji prawnej i dostosowania do RODO (GDPR) oraz krajowych przepisów o ochronie osób małoletnich przed komercyjnym udostępnieniem.',
    sections: [
      {
        id: 'controller-draft',
        title: '01. Status dokumentu i dane Administratora (do uzupełnienia)',
        paragraphs: [
          'Niniejszy dokument opisuje faktyczny sposób działania aplikacji Vibely w oparciu o wdrożone funkcje system konta Vibely oraz Vibely. Nie zawiera fikcyjnych danych rejestrowych, adresów ani deklaracji certyfikacji.',
          'Przed produkcyjnym udostępnieniem usługi podmiot wdrażający powinien skonsultować treść z prawnikiem oraz uzupełnić poniżej oficjalne dane Administratora Danych Osobowych i właściwą podstawę prawną przetwarzania (m.in. art. 6 i art. 8 RODO / GDPR).',
        ],
        facts: [
          {
            label: 'Administrator danych',
            value: '[Nazwa / forma prawna podmiotu prowadzącego usługę — do uzupełnienia po weryfikacji prawnej]',
          },
          {
            label: 'Adres i dane rejestrowe',
            value: '[Siedziba i identyfikatory rejestrowe — do uzupełnienia przed publikacją produkcyjną]',
          },
          {
            label: 'Kontakt ds. prywatności / RODO',
            value: '[Adres e-mail ds. ochrony danych / IOD — do uzupełnienia po weryfikacji prawnej]',
          },
        ],
      },
      {
        id: 'data-collected',
        title: '02. Jakie dane są zbierane',
        paragraphs: [
          'Zakres danych wynika bezpośrednio z funkcji, z których korzystasz w aplikacji. Vibely nie zbiera ukrytych profili reklamowych ani danych sprzedażowych od brokerów.',
        ],
        bullets: [
          'Dane uwierzytelniania i wieku: adres e-mail lub numer telefonu (w zależności od metody logowania), identyfikator konta Firebase UID, status weryfikacji konta, dostawca logowania (e-mail/hasło, Google, Apple lub numer telefonu SMS), data urodzenia lub potwierdzenie spełnienia wymogu wieku (16+) oraz znaczniki akceptacji Regulaminu i Polityki prywatności.',
          'Dane profilu: nazwa wyświetlana, unikalna nazwa użytkownika (@username), wybrany awatar (preset lub przesłany obraz), opis bio, tekst statusu, opcjonalna lokalizacja, preferowany nastrój oraz ustawienie konta prywatnego lub publicznego.',
          'Treści i interakcje społecznościowe: publikowane posty Vibe, klipy VibeClips, tagi i nastroje, komentarze i odpowiedzi, polubienia, głosy w klipach, zapisane posty, kolekcje, obserwacje oraz prośby o obserwację.',
          'Wiadomości prywatne: treść wiadomości bezpośrednich oraz metadane konwersacji (uczestnicy rozmowy, znaczniki czasu, status przeczytania).',
          'Preferencje i bezpieczeństwo: ustawienia aplikacji (motyw, kolor akcentu, język, ułatwienia dostępu, tryb Youth Safe Mode, zgody na wiadomości/komentarze/powiadomienia), lista zablokowanych użytkowników oraz prywatne zgłoszenia naruszeń i problemy z bezpieczeństwem.',
        ],
      },
      {
        id: 'how-used',
        title: '03. Jak dane są wykorzystywane',
        paragraphs: [
          'Przetwarzamy dane wyłącznie w celu uruchomienia funkcji aplikacji społecznościowej oraz ochrony użytkowników przed nadużyciami.',
        ],
        bullets: [
          'Utrzymanie sesji logowania, weryfikacja adresu e-mail i egzekwowanie minimalnego progu wiekowego.',
          'Wyświetlanie profili, strumienia Home, VibeClips, komentarzy, zapisanych kolekcji i powiadomień o aktywności.',
          'Egzekwowanie ustawień prywatności konta (publiczne lub prywatne), polityk komentarzy i interakcji oraz dwukierunkowego blokowania użytkowników.',
          'Obsługa zgłoszeń naruszeń, weryfikowana moderacja treści, lokalne limity częstotliwości chroniące przed spamem i tryb ochrony młodszych użytkowników (Youth Safe Mode).',
          'Vibely nie sprzedaje danych osobowych i nie wyświetla reklam śledzących opartych na zewnętrznych profilach behawioralnych.',
        ],
      },
      {
        id: 'firebase-storage',
        title: '04. Jak działa Firebase i jak dane są przechowywane',
        paragraphs: [
          'Warstwa zaplecza Vibely opiera się na usługach Google Firebase zabezpieczonych regułami Vibely oraz Storage Security Rules.',
          'Hasła użytkowników są przetwarzane wyłącznie przez system konta Vibely i nigdy nie są zapisywane w bazie Vibely. Adres e-mail lub numer telefonu użytkownika jest odizolowany w prywatnej podkolekcji (prywatnej strefie konta), do której dostęp ma wyłącznie właściciel konta.',
          'Ustawienia przeglądarki takie jak wybrany motyw, język, akcent kolorystyczny, ułatwienia dostępu oraz tymczasowe liczniki limitów anty-spamowych są zapisywane lokalnie w pamięci przeglądarki (localStorage), aby aplikacja reagowała natychmiastowo.',
        ],
      },
      {
        id: 'public-visibility',
        title: '05. Jakie dane są widoczne publicznie',
        paragraphs: [
          'Widoczność Twoich informacji zależy od tego, czy Twoje konto jest publiczne czy prywatne oraz jaki poziom widoczności wybierzesz przy każdym wpisie.',
        ],
        bullets: [
          'Podstawowe dane profilu (nazwa wyświetlana, @username, awatar, bio, preferowany nastrój, a także opcjonalnie wpisana lokalizacja) mogą być wyświetlane innym zalogowanym użytkownikom w celu wyszukiwania profili i oznaczania autorstwa.',
          'Posty i VibeClips z widocznością ustawioną jako publiczna w przestrzeni („space”) są widoczne w strumieniu Home, VibeClips, na profilu oraz w wynikach wyszukiwania — chyba że Twoje konto jest prywatne (wówczas dostęp mają zaakceptowani obserwujący) albo treść zostanie ograniczona lub ukryta przez moderację.',
          'Wpisy ustawione jako „followers”, „private” lub „draft” nie są prezentowane publicznie osobom nieuprawnionym.',
          'Adres e-mail, ustawienia osobiste (userSettings), lista blokad, zapisane posty, wiadomości prywatne oraz wysłane przez Ciebie zgłoszenia nie są publiczne.',
        ],
      },
      {
        id: 'media-files',
        title: '06. Jak działają pliki multimedialne',
        paragraphs: [
          'Przesyłanie własnych zdjęć i rolek wideo przechodzi walidację formatu oraz rozmiaru pliku (do 20 MB dla zdjęć i 150 MB dla filmów wideo).',
          'Gdy projekt ma aktywny kubełek chmura plików Vibely, pliki są zapisywane bezpiecznie w Storage pod ścieżką konta z odnośnikiem HTTPS; obrazy mogą być również optymalizowane po stronie przeglądarki do bezpiecznego formatu i zapisywane w Vibely.',
          'Usunięcie wpisu, rolki lub całego konta usuwa powiązane rekordy multimedialne.',
        ],
      },
      {
        id: 'direct-messages',
        title: '07. Jak działają wiadomości prywatne',
        paragraphs: [
          'Rozmowy bezpośrednie w sekcji Activity są tworzone jako dokumenty konwersacji i wiadomości w Vibely. Reguły bezpieczeństwa Vibely ograniczają odczyt i zapis wyłącznie do uczestników danej rozmowy.',
          'Możesz w każdej chwili wyłączyć otrzymywanie wiadomości prywatnych w Ustawieniach prywatności lub zablokować nadawcę. Dwukierunkowa blokada natychmiast blokuje wysyłanie nowych wiadomości i ukrywa konwersacje z zablokowaną osobą.',
          'Uwaga dotycząca bezpieczeństwa: jeśli druga strona rozmowy narusza zasady, możesz zgłosić wiadomość lub użytkownika do weryfikowanego zespołu moderacji — w takim przypadku treść objęta konkretnym zgłoszeniem może zostać sprawdzona przez moderatora wyłącznie w zakresie rozpatrzenia zgłoszenia.',
        ],
      },
      {
        id: 'reports-moderation',
        title: '08. Jak działają zgłoszenia i moderacja',
        paragraphs: [
          'Wszystkie zgłoszenia (postów, klipów VibeClips, komentarzy, profili, wiadomości oraz problemów z bezpieczeństwem) są ściśle prywatne. Do dokumentu zgłoszenia ma dostęp wyłącznie osoba zgłaszająca (podgląd statusu w Safety Center i Ustawieniach) oraz zweryfikowani moderatorzy i administratorzy po stronie reguł Vibely.',
          'Osoba zgłoszona nie widzi, kto wysłał zgłoszenie. Aby zapobiec nadużyciom, reguły bazy danych blokują ponowne zgłoszenie dokładnie tego samego obiektu przez tę samą osobę przez 10 minut.',
          'Vibely stosuje jawne, deterministyczne reguły bezpieczeństwa (analiza słów/wzorców i limity częstotliwości) oraz przegląd przez ludzi — nie używa ukrytej moderacji AI ani nie składa fałszywych obietnic automatycznego rozumienia kontekstu.',
        ],
      },
      {
        id: 'manage-and-delete',
        title: '09. Jak użytkownik zarządza danymi i usuwa konto',
        paragraphs: [
          'W panelu Ustawienia oraz Safety Center masz bezpośredni wpływ na swoje dane i widoczność:',
        ],
        bullets: [
          'Edycja profilu, przełączanie konta publicznego/prywatnego, zmiana zasad komentowania i interakcji oraz wyłączanie wiadomości prywatnych.',
          'Zarządzanie trybem Youth Safe Mode, kategoriami powiadomień i listą zablokowanych kont.',
          'Eksport własnych danych profilu, postów, ustawień i zgłoszeń do pliku JSON bezpośrednio w sekcji „Dane i pamięć”.',
          'Trwałe usunięcie konta w sekcji „Usunięcie konta” (po ponownym potwierdzeniu hasłem, przez Google/Apple lub kodem SMS): usuwa profil, prywatny rekord kontaktowy, rezerwację @username, Twoje posty, VibeClips, ustawienia, kolekcje, powiadomienia oraz samo konto w system konta Vibely.',
        ],
      },
      {
        id: 'gdpr-youth',
        title: '10. Prawa RODO/GDPR i ochrona osób niepełnoletnich',
        paragraphs: [
          'Rejestracja w Vibely jest dostępna od ukończenia 16. roku życia, a tryb Youth Safe Mode zapewnia dodatkową ochronę przed treściami wrażliwymi i przypomina o ostrożności w kontaktach z nieznajomymi.',
          'W ramach dostosowania do RODO (GDPR) użytkownikom przysługują co do zasady prawa: dostępu do danych, ich sprostowania, usunięcia („prawo do bycia zapomnianym”), ograniczenia przetwarzania, przenoszenia danych oraz wniesienia sprzeciwu lub skargi do właściwego organu nadzorczego. Szczegółowe okresy retencji kopii zapasowych oraz podstawa transferu danych poza EOG (w tym w ramach usług Google Firebase) wymagają finalnego doprecyzowania przez doradcę prawnego.',
        ],
      },
    ],
  },

  terms: {
    id: 'terms',
    kicker: 'Dokument 02 · Zasady korzystania z usługi',
    title: 'Regulamin Vibely (Terms of Service)',
    lead: 'Określa zasady zakładania konta, publikowania treści, poszanowania praw autorskich, dopuszczalne ograniczenia techniczne oraz ramy odpowiedzialności w aplikacji Vibely.',
    reviewScope:
      'Szkic regulaminu do weryfikacji przez prawnika pod kątem prawa właściwego, ochrony konsumentów, DSA i ochrony małoletnich.',
    sections: [
      {
        id: 'terms-status',
        title: '01. Charakter dokumentu i dane Usługodawcy (do uzupełnienia)',
        paragraphs: [
          'Ten regulamin opisuje rzeczywiste zasady działania aplikacji Vibely. Przed komercyjnym uruchomieniem należy uzupełnić formalne dane podmiotu udostępniającego usługę, jurysdykcję, procedurę reklamacyjną oraz tryb składania odwołań od decyzji moderacyjnych.',
        ],
        facts: [
          {
            label: 'Podmiot prowadzący',
            value: '[Nazwa i forma prawna podmiotu — do uzupełnienia po weryfikacji prawnej]',
          },
          {
            label: 'Prawo właściwe i sąd',
            value: '[Do określenia zgodnie z siedzibą i przepisami o ochronie konsumentów]',
          },
          {
            label: 'Kontakt formalny',
            value: '[Adres do doręczeń / e-mail kontaktowy — do uzupełnienia]',
          },
        ],
      },
      {
        id: 'usage-rules',
        title: '02. Zasady korzystania z Vibely',
        paragraphs: [
          'Korzystając z Vibely, zobowiązujesz się do poszanowania innych użytkowników oraz przestrzegania technicznych i społecznościowych zasad działania platformy.',
        ],
        bullets: [
          'Wiek i konto: korzystanie z aplikacji wymaga ukończenia co najmniej 16 lat oraz podania prawdziwej daty urodzenia w procesie weryfikacji wieku.',
          'Bezpieczeństwo konta: odpowiadasz za poufność swojego hasła i aktywność na swoim koncie. Jedna osoba nie powinna podszywać się pod innych twórców ani rezerwować nazw @username w złej wierze.',
          'Weryfikacja e-mail: przeglądanie i podstawowa konfiguracja wymagają aktywnej sesji, natomiast publikowanie wpisów, klipów VibeClips, przesyłanie zdjęć oraz wysyłanie wiadomości prywatnych wymaga potwierdzonego adresu e-mail.',
        ],
      },
      {
        id: 'publishing-rules',
        title: '03. Zasady publikowania treści',
        paragraphs: [
          'Możesz dzielić się wpisami tekstowymi, fotografiami oraz krótkimi formami VibeClips, dobierając odpowiedni nastrój, kategorię oraz zakres widoczności (przestrzeń publiczna „space”, obserwujący „followers”, konto prywatne lub szkic).',
        ],
        bullets: [
          'Publikuj wyłącznie treści zgodne z Zasadami społeczności (Community Guidelines) i obowiązującym prawem.',
          'Nie publikuj treści mogących szkodzić osobom niepełnoletnim, zachęcających do samookaleczeń, przemocy, oszustw ani spamu.',
          'Treści wymagające ostrożności mogą zostać oznaczone jako „limited” (ukryte za komunikatem ostrzegawczym i całkowicie wyłączone w trybie Youth Safe Mode) albo ukryte („hidden”) przez zweryfikowaną moderację.',
          'Wstępna kontrola treści w aplikacji opiera się na deterministycznych regułach lokalnych i limitach częstotliwości, a nie na płatnym lub ukrytym modelu AI.',
        ],
      },
      {
        id: 'copyright-rules',
        title: '04. Zasady dotyczące praw autorskich',
        paragraphs: [
          'Zachowujesz pełnię praw autorskich i majątkowych do oryginalnych treści, które tworzysz i publikujesz w Vibely.',
          'Publikując materiał w Vibely, udzielasz wyłącznie ograniczonej, niewyłącznej i nieodpłatnej licencji technicznej na przechowywanie, skalowanie/kompresję obrazu oraz wyświetlanie go innym użytkownikom zgodnie z wybranym przez Ciebie ustawieniem widoczności. Licencja wygasa po usunięciu danej treści lub zamknięciu konta.',
          'Zabrania się publikowania cudzych zdjęć, grafik, nagrań, tekstów lub znaków towarowych bez wymaganych praw lub wyraźnej zgody właściciela praw.',
        ],
      },
      {
        id: 'restrictions',
        title: '05. Ograniczenia techniczne i zakaz nadużyć',
        paragraphs: [
          'Aby chronić stabilność bezpłatnej infrastruktury i komfort społeczności, obowiązują następujące ograniczenia:',
        ],
        bullets: [
          'Zakaz spamowania i obchodzenia limitów interakcji (okien czasowych dla postów, komentarzy, reakcji, wiadomości i zgłoszeń).',
          'Zakaz omijania blokad użytkowników poprzez tworzenie kolejnych kont oraz zakaz nękania przez zgłoszenia (obowiązuje 10-minutowa blokada ponownego zgłoszenia tego samego celu).',
          'Zakaz zautomatyzowanego pobierania danych (scrapingu), testów penetracyjnych bez zgody operatora oraz prób obejścia reguł zasady bezpieczeństwa Vibely.',
        ],
      },
      {
        id: 'liability',
        title: '06. Odpowiedzialność, moderacja i zakończenie korzystania',
        paragraphs: [
          'Każdy użytkownik ponosi indywidualną odpowiedzialność za materiały, które publikuje i wysyła w ramach aplikacji. Usługodawca nie ponosi odpowiedzialności za treści tworzone przez osoby trzecie do czasu uzyskania wiarygodnej informacji o naruszeniu i podjęcia działań moderacyjnych.',
          'W przypadku naruszenia Regulaminu lub Zasad społeczności zweryfikowani moderatorzy lub administratorzy mogą ograniczyć widoczność treści, ukryć wpis, nałożyć ostrzeżenie, ograniczyć funkcje albo zablokować konto.',
          'Aplikacja w bieżącej konfiguracji działa bez gwarancji ciągłości właściwych dla komercyjnych umów SLA. Możesz w każdej chwili zaprzestać korzystania z Vibely i trwale usunąć konto w Ustawieniach.',
        ],
      },
    ],
  },

  guidelines: {
    id: 'guidelines',
    kicker: 'Dokument 03 · Bezpieczna i życzliwa społeczność',
    title: 'Zasady społeczności (Community Guidelines)',
    lead: 'Jasny zbiór reguł chroniących kulturę rozmów, prywatność oraz bezpieczeństwo wszystkich użytkowników Vibely — ze szczególną troską o młodszych odbiorców.',
    reviewScope:
      'Szkic zasad społecznościowych spójny z mechanizmami moderacji wdrożonymi w Safety Center i zabezpieczeniach serwera.',
    sections: [
      {
        id: 'no-harassment',
        title: '01. Bez nękania, gróźb i prześladowania',
        paragraphs: [
          'Vibely powstało jako spokojna przestrzeń twórcza. Niedopuszczalne jest zastraszanie, wyśmiewanie, uporczywe zaczepianie czy organizowanie ataków przeciwko innym osobom.',
        ],
        bullets: [
          'Szanuj decyzję o blokadzie — zakazane jest kontaktowanie się przez inne konta po zablokowaniu.',
          'Zakazane są groźby przemocy, życzenia śmierci lub krzywdy oraz uporczywe komentowanie mające na celu poniżenie autora.',
        ],
      },
      {
        id: 'no-discrimination',
        title: '02. Bez dyskryminacji i mowy nienawiści',
        paragraphs: [
          'Nie tolerujemy ataków, dehumanizacji ani nawoływania do nienawiści wobec osób lub grup ze względu na cechy chronione.',
        ],
        bullets: [
          'Zakazane są treści dyskryminujące ze względu na rasę, pochodzenie etniczne, narodowość, wyznanie, płeć, tożsamość płciową, orientację seksualną, niepełnosprawność czy wiek.',
          'Krytyka idei i konstruktywna dyskusja są dozwolone, dopóki nie przeradzają się w obrażanie ludzi ani podżeganie do wykluczenia.',
        ],
      },
      {
        id: 'no-dangerous-content',
        title: '03. Bez niebezpiecznych treści i ochrona małoletnich',
        paragraphs: [
          'Bezpieczeństwo fizyczne i psychiczne użytkowników — szczególnie osób młodszych — ma najwyższy priorytet.',
        ],
        bullets: [
          'Bezwzględnie zakazane jest promowanie lub instruowanie w zakresie samookaleczeń, samobójstw, zaburzeń odżywiania, przemocy czy nielegalnych i niebezpiecznych wyzwań.',
          'Zero tolerancji dla jakiejkolwiek formy wykorzystywania, groomingu lub seksualizacji osób niepełnoletnich.',
          'W przypadku wykrycia treści wskazujących na kryzys aplikacja wyświetla neutralną pomocną informację z numerami wsparcia (116 111, 116 123, 112).',
        ],
      },
      {
        id: 'no-spam',
        title: '04. Bez spamowania, oszustw i manipulacji',
        paragraphs: [
          'Dbaj o autentyczność rozmów i nie zaśmiecaj przestrzeni powtarzalnymi treściami ani próbami wyłudzeń.',
        ],
        bullets: [
          'Zakazane jest masowe wysyłanie identycznych postów, komentarzy lub wiadomości, publikowanie linków phishingowych oraz fałszywych obietnic korzyści finansowych.',
          'Nie próbuj omijać limitów interakcji ani nadużywać przycisku zgłaszania wobec osób, z którymi po prostu się nie zgadzasz.',
        ],
      },
      {
        id: 'no-privacy-violations',
        title: '05. Bez naruszania prywatności',
        paragraphs: [
          'Każdy ma prawo do kontroli nad swoimi danymi kontaktowymi i prywatnymi rozmowami.',
        ],
        bullets: [
          'Zakazany jest doxxing — publikowanie cudzych adresów domowych, numerów telefonów, dokumentów, prywatnych adresów e-mail czy miejsca szkoły/pracy bez wyraźnej zgody.',
          'Nie udostępniaj publicznie zrzutów ekranu prywatnych wiadomości w celu zawstydzenia lub zastraszenia drugiej osoby.',
        ],
      },
      {
        id: 'no-unauthorized-rights',
        title: '06. Bez publikowania materiałów bez odpowiednich praw',
        paragraphs: [
          'Szanuj pracę innych twórców — publikuj własne fotografie, grafiki, teksty i klipy albo materiały, do których masz wyraźną licencję lub pozwolenie.',
          'Nie usuwaj podpisów twórców i nie przypisuj sobie cudzego autorstwa.',
        ],
      },
      {
        id: 'clear-moderation',
        title: '07. Jasne zasady moderacji',
        paragraphs: [
          'Chcemy, aby każdy wiedział, jak działają decyzje porządkowe w Vibely:',
        ],
        bullets: [
          'Wstępna ochrona obejmuje deterministyczne reguły bezpieczeństwa oraz limity częstotliwości (rate limits) — bez fałszywych deklaracji o automatycznej moderacji AI.',
          'Zgłoszenia trafiają do prywatnej kolejki weryfikowanych moderatorów i administratorów; osoby nieuprawnione nie mają do niej dostępu.',
          'Dostępne środki są stopniowane: oznaczenie treści jako o ograniczonej widoczności („limited” — ukrywane za zasłoną ostrzegawczą i całkowicie wyłączone w Youth Safe Mode), ukrycie treści („hidden”), formalne ostrzeżenie na koncie lub blokada konta przy poważnych lub powtarzających się naruszeniach.',
          'Każda decyzja moderatora trafia do dziennika audytu w kolekcji moderation, a użytkownik otrzymuje powiadomienie systemowe o podjętym działaniu.',
        ],
      },
    ],
  },

  about: {
    id: 'about',
    kicker: 'Dokument 04 · Filozofia i architektura platformy',
    title: 'O Vibely',
    lead: 'Vibely to spokojna, estetyczna przestrzeń społecznościowa skupiona na dzieleniu się nastrojem, notatkami wizualnymi i krótkimi formami VibeClips — bez hałaśliwych reklam i manipulacyjnych mechanizmów uwagi.',
    reviewScope:
      'Opis zgodny wyłącznie z rzeczywistymi funkcjami i architekturą aplikacji — bez wymyślonej historii firmy ani fikcyjnych nagród.',
    sections: [
      {
        id: 'idea',
        title: '01. Idea: „Find your vibe.”',
        paragraphs: [
          'Większość serwisów społecznościowych optymalizuje projekt pod kątem pośpiechu, agresywnego zasięgu i nieustannego bodźcowania powiadomieniami. Vibely projektowano z myślą o przeciwnym podejściu: czytelnym rytmie dnia, kategoryzacji treści według nastrojów oraz realnej kontroli nad prywatnością.',
          'Aplikacja nie wysyła manipulacyjnych powiadomień ponaglających i pozwala jednym ruchem przejść na konto prywatne, włączyć tryb wysokiego kontrastu, redukcji ruchu lub Youth Safe Mode.',
        ],
      },
      {
        id: 'core-spaces',
        title: '02. Najważniejsze moduły aplikacji',
        paragraphs: [
          'Vibely łączy najważniejsze funkcje nowoczesnej platformy społecznościowej w przejrzystym układzie:',
        ],
        bullets: [
          'Home i Dodaj rolkę: strumień postów, wyszukiwanie użytkowników, statusy VibeStory oraz szybkie dodawanie rolek 9:16 z galerii.',
          'VibeClips: pełnoekranowe krótkie filmy dopasowane do historii oglądania z poszanowaniem prywatności i blokad.',
          'Activity i Wiadomości: grupowane powiadomienia o rzeczywistych interakcjach (obserwacje, prośby, polubienia, komentarze, odpowiedzi) oraz prywatne rozmowy 1:1.',
          'Settings i Safety Center: kompletne centrum preferencji (akcenty kolorystyczne, dostępność, język, eksport danych, usuwanie konta) oraz rozbudowany system bezpieczeństwa i moderacji.',
        ],
      },
      {
        id: 'architecture',
        title: '03. Przejrzyste fundamenty technologiczne',
        paragraphs: [
          'Warstwa interfejsu została zbudowana w oparciu o React, TypeScript i Tailwind CSS w dopracowanym trybie ciemnym oraz z obsługą wielu języków.',
          'Warstwa danych wykorzystuje system konta Vibely oraz Vibely z rygorystycznymi regułami bezpieczeństwa  z rygorystyczną ochroną prywatności i bez fałszywych zapewnień o sztucznej inteligencji w moderacji.',
        ],
      },
      {
        id: 'project-status',
        title: '04. Status informacyjny projektu',
        paragraphs: [
          'Vibely funkcjonuje w formie kompletnej aplikacji gotowej do wdrożenia i testów w środowisku Firebase. Przed publicznym uruchomieniem komercyjnym właściciel projektu powinien uzupełnić formalne dane podmiotu odpowiedzialnego i skonsultować komplet dokumentów prawnych z prawnikiem.',
        ],
      },
    ],
  },

  safety: {
    id: 'safety',
    kicker: 'Dokument 05 · Ochrona użytkowników i młodszych odbiorców',
    title: 'Safety Center Vibely',
    lead: 'Przegląd narzędzi bezpieczeństwa, blokowania, prywatnych zgłoszeń, ochrony osób młodszych oraz zweryfikowanej moderacji dostępnych w całej aplikacji.',
    reviewScope:
      'Zalogowani użytkownicy mogą otworzyć interaktywne Safety Center (/safety), zarządzać blokadami, wysyłać zgłoszenia i przeglądać status własnych spraw.',
    sections: [
      {
        id: 'safety-pillars',
        title: '01. Warstwy ochrony w codziennym korzystaniu',
        paragraphs: [
          'System bezpieczeństwa działa równolegle we wszystkich miejscach aplikacji: w strumieniu Home, VibeClips, komentarzach, na profilach oraz w wiadomościach prywatnych.',
        ],
        bullets: [
          'Dwukierunkowe blokowanie: zablokowanie użytkownika ukrywa jego posty, klipy, komentarze, profil w wynikach wyszukiwania oraz blokuje rozmowy prywatne i powiadomienia w obie strony.',
          'Prywatne zgłoszenia 6 typów celów: możesz zgłosić post, VibeClip, komentarz, profil użytkownika, wiadomość prywatną lub błąd bezpieczeństwa — zawsze z wyborem powodu i możliwością dodania opisu.',
          'Ochrona przed nadużywaniem zgłoszeń: baza danych egzekwuje 10-minutowy odstęp pomiędzy zgłoszeniami tego samego obiektu przez tego samego użytkownika.',
          'Limity anty-spamowe: mechanizm limitów interakcji ogranicza masowe publikowanie, komentowanie, reagowanie i wysyłanie wiadomości w krótkich oknach czasowych.',
        ],
      },
      {
        id: 'youth-protection',
        title: '02. Ochrona młodszych użytkowników i Youth Safe Mode',
        paragraphs: [
          'W trosce o młodszych użytkowników rejestracja w Vibely wymaga ukończenia 16 lat, a tryb Youth Safe Mode stanowi domyślnie wspieraną tarczę ochronną.',
        ],
        bullets: [
          'Ukrywanie treści ograniczonych: gdy Youth Safe Mode jest aktywny, posty, klipy i komentarze oznaczone przez moderację jako „limited” są całkowicie odfiltrowywane zamiast wyświetlania za rozwijaną zasłoną.',
          'Ostrożność w rozmowach: w wątkach wiadomości prywatnych z osobami, których nie obserwujesz, wyświetlane jest spokojne przypomnienie o niepodawaniu prywatnych danych i możliwości natychmiastowego zablokowania.',
          'Brak ciemnych wzorców: system powiadomień nie wysyła manipulacyjnych alertów wymuszających powrót do aplikacji.',
        ],
      },
      {
        id: 'honest-screening',
        title: '03. Uczciwa informacja o weryfikacji treści (bez fałszywego AI)',
        paragraphs: [
          'Vibely wprost informuje, jak działa wstępne sprawdzanie treści: używamy lokalnych, deterministycznych reguł wykrywających podejrzane wzorce spamu/phishingu i sygnały kryzysowe oraz limitów częstotliwości.',
          'Nie deklarujemy używania modeli AI moderation tam, gdzie działają reguły deterministyczne oraz ręczna weryfikacja przez zespół moderacji.',
        ],
        callout: {
          title: 'Wsparcie w sytuacjach kryzysowych',
          body: 'Jeśli Ty lub ktoś w Twoim otoczeniu doświadcza kryzysu psychicznego lub zagrożenia bezpieczeństwa, skorzystaj z bezpłatnej pomocy specjalistów: 116 111 (Telefon Zaufania dla Dzieci i Młodzieży), 116 123 (Kryzysowy Telefon Zaufania dla Dorosłych), 988 (wsparcie kryzysowe w USA/Kanadzie) lub numer alarmowy 112.',
          tone: 'caution',
        },
      },
      {
        id: 'verified-moderation',
        title: '04. Weryfikowana moderacja i reagowanie na problemy z bezpieczeństwem',
        paragraphs: [
          'Dostęp do kolejki zgłoszeń i działań porządkowych nie jest oparty wyłącznie na ukryciu przycisku w przeglądarce — jest egzekwowany po stronie serwera przez zabezpieczenia po stronie serwera sprawdzające zweryfikowany adres e-mail oraz dokumenty w uprawnieniach zespołu.',
          'Każde zgłoszenie bezpieczeństwa („security_issue”) pozwala użytkownikom zgłosić lukę, podejrzane przejęcie konta lub incydent bezpośrednio do prywatnej kolejki administratorów.',
        ],
      },
    ],
  },

  'data-policy': {
    id: 'data-policy',
    kicker: 'Dokument 06 · Przejrzystość techniczna i mapa danych',
    title: 'Polityka danych (Data Policy)',
    lead: 'Szczegółowy opis techniczny danych w aplikacji, reguł dostępu, pamięci lokalnej przeglądarki, obsługi mediów oraz narzędzi kontroli danych użytkownika.',
    reviewScope:
      'Dokumentacja techniczno-prawna przygotowana jako załącznik do weryfikacji zgodności z RODO (GDPR).',
    sections: [
      {
        id: 'firestore-map',
        title: '01. Struktura i przeznaczenie danych w aplikacji',
        paragraphs: [
          'Dane aplikacji są uporządkowane w rozdzielonych kolekcjach dokumentów, tak aby oddzielić treści publiczne od prywatnych danych konta:',
        ],
        facts: [
          {
            label: 'users & private/info',
            value: 'Profil użytkownika (nazwa, @handle, awatar, bio, prywatność, status bezpieczeństwa) + odizolowany rekord prywatny z adresem e-mail lub numerem telefonu.',
          },
          {
            label: 'usernames',
            value: 'Lekki indeks unikalności nazw @username pozwalający weryfikować dostępność nazwy bez ujawniania danych osobowych.',
          },
          {
            label: 'posts, clips, comments',
            value: 'Wpisy tekstowe/zdjęciowe, krótkie klipy VibeClips oraz komentarze z metadanymi widoczności i statusem moderacji.',
          },
          {
            label: 'likes, clipVotes, follows, savedPosts, collections',
            value: 'Relacje społecznościowe, zapisane treści i prywatne lub publiczne kolekcje użytkownika.',
          },
          {
            label: 'conversations & messages',
            value: 'Wątki 1:1 i wiadomości prywatne odczytywane wyłącznie przez uczestników konwersacji.',
          },
          {
            label: 'userSettings, blockedUsers, notifications',
            value: 'Indywidualne preferencje (motyw, język, prywatność, Youth Safe Mode), dwukierunkowe blokady oraz powiadomienia użytkownika.',
          },
          {
            label: 'reports, reportLocks, moderation, moderators, admins',
            value: 'Prywatne zgłoszenia, 10-minutowe blokady duplikatów zgłoszeń, dziennik audytu decyzji oraz weryfikowane po stronie serwera role personelu.',
          },
        ],
      },
      {
        id: 'access-control',
        title: '02. Reguły kontroli dostępu (server security rules)',
        paragraphs: [
          'Każde zapytanie do bazy danych jest weryfikowane przez reguły po stronie Firebase przed zwróceniem lub zapisem dokumentu.',
        ],
        bullets: [
          'Domyślna odmowa (default deny): dostęp do ścieżek nieopisanych w regułach jest automatycznie blokowany.',
          'Izolacja właściciela: userSettings, savedPosts, blockedUsers i podkolekcja private/info mogą być odczytane wyłącznie przez właściciela konta.',
          'Prywatność rozmów i zgłoszeń: wiadomości są dostępne tylko dla uid wymienionych w participants rozmowy; zgłoszenia mogą odczytać wyłącznie ich autor oraz zweryfikowany moderator lub administrator.',
          'Ochrona pól systemowych: autor posta nie może samodzielnie zdjąć oznaczenia moderationStatus nadanego przez moderację.',
        ],
      },
      {
        id: 'browser-storage',
        title: '03. Pamięć lokalna przeglądarki (localStorage)',
        paragraphs: [
          'Vibely przechowuje w przeglądarce użytkownika wyłącznie dane niezbędne do wygody korzystania i ochrony przed spamem:',
        ],
        bullets: [
          'Preferowany motyw (jasny/ciemny), kolor akcentu, wybrany język (PL/EN) oraz ustawienia dostępności (redukcja ruchu, wysoki kontrast, rozmiar tekstu).',
          'Znaczniki lokalnych okien czasowych używane do kontroli limitów częstotliwości publikacji i zgłoszeń.',
          'Brak reklamowych plików cookie śledzących oraz brak przekazywania identyfikatorów do sieci reklamowych.',
        ],
      },
      {
        id: 'media-spark',
        title: '04. Przechowywanie plików multimedialnych na planie bezpłatnym',
        paragraphs: [
          'Aby zachować w pełni bezpłatne działanie bez dodatkowych opłat, przesyłane zdjęcia i awatary są walidowane oraz kompresowane lokalnie w przeglądarce przed zapisem.',
          'Jeśli w środowisku skonfigurowano chmura plików Vibely, obrazy mogą być przechowywane w Storage z zachowaniem weryfikacji adresu e-mail i limitu rozmiaru; przy braku Storage działa bezpłatny zapis zoptymalizowanego obrazu bezpośrednio w Vibely.',
        ],
      },
      {
        id: 'export-retention',
        title: '05. Eksport, sprostowanie, usunięcie i retencja',
        paragraphs: [
          'Zalogowany użytkownik może w Ustawieniach wyeksportować swoje dane do pliku JSON, poprawić dane profilu i ustawienia lub uruchomić procedurę całkowitego usunięcia konta.',
          'Nota do weryfikacji prawnej: przed uruchomieniem komercyjnym należy doprecyzować maksymalne okresy przechowywania dzienników moderacji (kolekcja moderation) i zgłoszeń zamkniętych w świetle uzasadnionego interesu administratora i obowiązków wynikających z RODO/GDPR.',
        ],
      },
    ],
  },

  copyright: {
    id: 'copyright',
    kicker: 'Dokument 07 · Własność intelektualna i prawa twórców',
    title: 'Polityka praw autorskich (Copyright Policy)',
    lead: 'Zasady ochrony własności intelektualnej twórców w Vibely, zakres licencji udzielanej przy publikacji oraz procedura zgłaszania naruszeń praw autorskich.',
    reviewScope:
      'Szkic polityki praw autorskich do dostosowania przez doradcę prawnego (m.in. pod kątem prawa autorskiego UE / Polski oraz ewentualnych procedur DMCA).',
    sections: [
      {
        id: 'ownership',
        title: '01. Poszanowanie praw autorskich i własność treści',
        paragraphs: [
          'W Vibely szanujemy pracę twórców. Publikując posty, fotografie, grafiki, opisy lub VibeClips, potwierdzasz, że jesteś autorem materiału albo posiadasz odpowiednią licencję lub zgodę na jego udostępnienie.',
          'Przekazanie materiału do aplikacji nie przenosi na Vibely majątkowych praw autorskich do Twojej twórczości.',
        ],
      },
      {
        id: 'platform-license',
        title: '02. Ograniczona licencja na działanie aplikacji',
        paragraphs: [
          'Aby aplikacja mogła technicznie zapisać, skompresować, dopasować do ekranu i wyświetlić Twoje treści innym użytkownikom zgodnie z wybraną widocznością, udzielasz Vibely niewyłącznej, nieodpłatnej i ograniczonej wyłącznie do działania platformy licencji na ich przechowywanie i publiczne udostępnianie w wybranych przez Ciebie ramach.',
          'Licencja ta kończy się z chwilą usunięcia konkretnego materiału albo usunięcia konta przez użytkownika (z zastrzeżeniem rozsądnego czasu technicznej propagacji i ewentualnych wymogów prawnych po weryfikacji).',
        ],
      },
      {
        id: 'prohibited-materials',
        title: '03. Materiały niedozwolone bez zgody',
        paragraphs: [
          'Bez upoważnienia właściciela praw nie wolno publikować w szczególności:',
        ],
        bullets: [
          'Cudzych fotografii, ilustracji, grafik, zrzutów z filmów czy utworów muzycznych pobranych z internetu bez wolnej licencji lub zgody.',
          'Treści pozbawionych oznaczenia autorstwa, znaków wodnych usuniętych w celu ukrycia źródła lub materiałów podszywających się pod cudze portfolio.',
          'Treści naruszających chronione znaki towarowe w sposób wprowadzający innych użytkowników w błąd co do tożsamości marki lub twórcy.',
        ],
      },
      {
        id: 'reporting-infringement',
        title: '04. Jak zgłosić naruszenie praw autorskich',
        paragraphs: [
          'Jeśli zauważysz w Vibely materiał naruszający Twoje prawa autorskie lub prawa innego twórcy, możesz skorzystać z wbudowanego przycisku „Zgłoś” bezpośrednio przy poście, VibeClip, komentarzu lub profilu i wybrać powód „Naruszenie praw autorskich” (copyright).',
          'Zgłoszenia trafiają do prywatnej kolejki weryfikowanych moderatorów, którzy mogą ograniczyć lub ukryć kwestionowany materiał.',
        ],
        facts: [
          {
            label: 'Formalny kontakt ds. roszczeń / DMCA',
            value: '[Adres e-mail / formularz dla właścicieli praw autorskich spoza aplikacji — do uzupełnienia po weryfikacji prawnej]',
          },
          {
            label: 'Wymagane informacje w zgłoszeniu',
            value: 'Wskazanie spornej treści (link / ID), opis utworu chronionego oraz uzasadnienie posiadania praw lub pełnomocnictwa.',
          },
        ],
      },
      {
        id: 'repeat-policy',
        title: '05. Powtarzające się naruszenia i wyjątki ustawowe',
        paragraphs: [
          'Konta, na których dochodzi do powtarzających się, potwierdzonych naruszeń praw autorskich, mogą otrzymać ostrzeżenia, ograniczenia publikacji lub zostać zablokowane przez administratorów.',
          'Dozwolony użytek / prawo cytatu: ocena wyjątków ustawowych (np. prawo cytatu, parodia, edukacja) zależy od właściwego prawa krajowego lub unijnego — szczegółowe zasady procedury „notice-and-takedown” oraz kontr-zawiadomień powinny zostać doprecyzowane w toku przeglądu prawnego przed uruchomieniem komercyjnym.',
        ],
      },
    ],
  },
};

const EN_DOCS: Record<InfoDocId, InfoDocumentContent> = {
  privacy: {
    id: 'privacy',
    kicker: 'Document 01 · Privacy & Data Protection',
    title: 'Vibely Privacy Policy',
    lead: 'Explains clearly what data is collected in Vibely, how Firebase stores and protects it, what information is visible to others, and how you can manage or delete your account at any time.',
    reviewScope:
      'Informational draft prepared for review by qualified legal counsel and adaptation to GDPR and applicable youth-protection regulations prior to commercial release.',
    sections: [
      {
        id: 'controller-draft',
        title: '01. Draft Status & Data Controller Details (To Be Completed)',
        paragraphs: [
          'This policy reflects the actual technical implementation of Vibely using system konta Vibely and Vibely. It deliberately avoids invented company names, street addresses, or false compliance certifications.',
          'Before commercial launch, the operator deploying this service should have legal counsel review this draft and complete the official Data Controller identity, legal bases (such as GDPR Articles 6 and 8), and contact channels below.',
        ],
        facts: [
          {
            label: 'Data Controller',
            value: '[Legal name / entity operating Vibely — to be completed after legal review]',
          },
          {
            label: 'Registered Address & IDs',
            value: '[Jurisdiction address and registration numbers — to be completed before commercial launch]',
          },
          {
            label: 'Privacy / GDPR Contact',
            value: '[Privacy or DPO contact email — to be completed after legal review]',
          },
        ],
      },
      {
        id: 'data-collected',
        title: '02. What Data Is Collected',
        paragraphs: [
          'Data collection is limited to what is directly needed for the community features you choose to use. Vibely does not purchase third-party ad profiles or sell personal records.',
        ],
        bullets: [
          'Account & age-gate data: email address or phone number (depending on sign-in method), Firebase UID, account verification status, authentication provider (email/password, Google, Apple, or Phone SMS), date-of-birth age confirmation (16+), and timestamps of Terms/Privacy acceptance.',
          'Profile data: display name, unique @username, chosen avatar (preset or uploaded image), bio, status text, optional location, preferred mood, and public or private account preference.',
          'Community content & interactions: Vibe posts, VibeClips, tags and moods, comments and replies, likes, clip votes, saved posts, collections, follows, and follow requests.',
          'Direct messages: message contents and conversation metadata (participant IDs, timestamps, read status).',
          'Preferences & safety records: userSettings (theme, accent color, language, accessibility, Youth Safe Mode, DM/comment/notification settings), blocked users list, and private violation or security reports.',
        ],
      },
      {
        id: 'how-used',
        title: '03. How Data Is Used',
        paragraphs: [
          'We process data strictly to operate Vibely features and protect members from abuse and spam.',
        ],
        bullets: [
          'Authenticating sessions, verifying email addresses, and enforcing the minimum age requirement.',
          'Rendering profiles, Home feed, VibeClips, comments, collections, and activity notifications.',
          'Enforcing account privacy (public vs. private), comment/interaction policies, and bidirectional user blocks.',
          'Handling violation reports, verified human moderation, anti-spam rate limits, and Youth Safe Mode filtering.',
          'Vibely does not sell personal data or run behavioral cross-site ad tracking.',
        ],
      },
      {
        id: 'firebase-storage',
        title: '04. How Firebase Works & How Data Is Stored',
        paragraphs: [
          'Vibely runs on Google Firebase secured by Vibely and Storage Security Rules.',
          'Passwords are handled exclusively by system konta Vibely and are never written into Vibely documents. Your email address or phone number is isolated inside an owner-only private subcollection (prywatnej strefie konta) inaccessible to other users.',
          'Browser localStorage is used strictly for immediate interface preferences (theme, accent, language, accessibility settings) and lightweight local anti-spam rate-limit timers.',
        ],
      },
      {
        id: 'public-visibility',
        title: '05. What Data Is Publicly Visible',
        paragraphs: [
          'Visibility depends on whether your account is set to public or private and the visibility setting chosen on each post or clip.',
        ],
        bullets: [
          'Core profile fields (display name, @username, avatar, bio, preferred mood, and optional location if entered) may appear to signed-in users in profile search and post headers.',
          'Posts and VibeClips marked as public (“space”) appear in Home, VibeClips, and feeds unless your account is private (restricted to approved followers) or moderated as limited/hidden.',
          'Items set to “followers”, “private”, or “draft” are withheld from unauthorized viewers.',
          'Your email address, personal userSettings, blocked users list, saved bookmarks, direct messages, and submitted reports are never made public.',
        ],
      },
      {
        id: 'media-files',
        title: '06. How Media Files Work',
        paragraphs: [
          'Uploading custom photos and reels passes strict format and file-size validation (up to 20 MB for images and 150 MB for videos).',
          'When chmura plików Vibely is active, uploaded files are stored securely under your UID path with HTTPS references; images may also be safely compressed in-browser and persisted in Vibely.',
          'Deleting a post, reel, or your account removes its associated media records.',
        ],
      },
      {
        id: 'direct-messages',
        title: '07. How Direct Messages Work',
        paragraphs: [
          'Direct messages in Activity are stored as Vibely conversation and message documents. server security rules restrict read and write access exclusively to the participants listed on that conversation.',
          'You can disable incoming direct messages at any time in Privacy Settings or block any account. Bidirectional blocking immediately hides conversations and blocks new messages between both accounts.',
          'Safety note: if a participant sends abusive messages, you can report the message or account; verified moderators can review only the specific reported record when resolving the safety ticket.',
        ],
      },
      {
        id: 'reports-moderation',
        title: '08. How Reports Work',
        paragraphs: [
          'All reports (posts, VibeClips, comments, profiles, direct messages, and security issues) are strictly private. Only the reporter (tracking status in Safety Center or Settings) and verified moderators/administrators can read report records.',
          'Reported users are never shown who reported them. To prevent report abuse, Vibely rules enforce a 10-minute cooldown before the same user can report the same target again.',
          'Vibely uses transparent deterministic rules (pattern checks and rate limits) alongside human moderation — we do not claim AI moderation.',
        ],
      },
      {
        id: 'manage-and-delete',
        title: '09. How You Manage Your Data & Delete Your Account',
        paragraphs: [
          'You remain in direct control of your information from Settings and Safety Center:',
        ],
        bullets: [
          'Edit your profile, toggle private account mode, restrict comments or interactions, and toggle direct messages.',
          'Configure Youth Safe Mode, notification categories, and your blocked users list.',
          'Export a JSON archive of your profile, posts, settings, and reports from Data & Storage in Settings.',
          'Permanently delete your account in Settings -> Delete Account (after password, Google/Apple, or SMS OTP re-authentication), removing your profile, private contact record, @username reservation, posts, VibeClips, collections, notifications, settings, and konto Vibely login.',
        ],
      },
      {
        id: 'gdpr-youth',
        title: '10. GDPR Rights & Protection of Minors',
        paragraphs: [
          'Account registration requires users to be at least 16 years old, and Youth Safe Mode provides an extra safety layer against sensitive content and stranger-DM risks.',
          'Under GDPR principles, individuals are generally entitled to access, rectification, erasure (“right to be forgotten”), restriction of processing, data portability, and objection or complaint to a supervisory authority. Formal retention schedules and cross-border transfer disclosures (including Google Firebase infrastructure regions) should be finalized by legal counsel before production rollout.',
        ],
      },
    ],
  },

  terms: {
    id: 'terms',
    kicker: 'Document 02 · Platform Terms',
    title: 'Vibely Terms of Service',
    lead: 'Outlines rules of use, user responsibilities, technical limitations, publishing standards, and copyright terms for participating in Vibely.',
    reviewScope:
      'Structured draft intended for review by legal counsel regarding applicable jurisdiction, consumer law, DSA obligations, and minor protections.',
    sections: [
      {
        id: 'terms-status',
        title: '01. Draft Scope & Service Operator Details (To Be Completed)',
        paragraphs: [
          'These Terms reflect how Vibely currently operates in code. Before commercial launch, the service operator should add legal entity details, governing law, complaint procedures, and moderation appeal channels.',
        ],
        facts: [
          {
            label: 'Service Operator',
            value: '[Legal entity name — to be completed after legal review]',
          },
          {
            label: 'Governing Law & Venue',
            value: '[To be specified by legal counsel according to jurisdiction]',
          },
          {
            label: 'Legal Contact',
            value: '[Official contact address / email — to be completed]',
          },
        ],
      },
      {
        id: 'usage-rules',
        title: '02. Rules of Use',
        paragraphs: [
          'By creating an account or accessing Vibely, you agree to follow community safety rules and respect platform security boundaries.',
        ],
        bullets: [
          'Eligibility: you must be at least 16 years old and provide accurate birth-date confirmation during onboarding.',
          'Account integrity: safeguard your credentials, choose an authentic @username, and do not impersonate individuals, brands, or moderators.',
          'Email verification: publishing posts or VibeClips, uploading images, and sending direct messages require a verified email address.',
        ],
      },
      {
        id: 'publishing-rules',
        title: '03. Publishing Rules & Visibility',
        paragraphs: [
          'You may publish text notes, images, and VibeClips with mood tags and explicit visibility scopes (space, followers, private, or draft).',
        ],
        bullets: [
          'All content must comply with the Community Guidelines and applicable laws.',
          'Do not post content that harms minors, encourages self-harm or violence, spreads scams/phishing, or infringes third-party rights.',
          'Moderated content may be marked “limited” (collapsed behind a warning screen and hidden in Youth Safe Mode) or “hidden” by verified moderators.',
          'Pre-publish screening uses local deterministic keyword/pattern checks and rate limits, with no false claim of AI moderation.',
        ],
      },
      {
        id: 'copyright-rules',
        title: '04. Copyright Rules',
        paragraphs: [
          'You retain ownership of the original content you create and share on Vibely.',
          'By posting content, you grant Vibely a limited, non-exclusive, royalty-free technical license solely to store, resize/compress for display, and render that content according to your chosen visibility settings. This license ends when you delete the content or your account.',
          'You must own or hold valid permission for any image, text, audio, or clip you upload.',
        ],
      },
      {
        id: 'restrictions',
        title: '05. Limitations & Prohibited Conduct',
        paragraphs: [
          'To keep the community safe and protect free-tier infrastructure stability, the following are prohibited:',
        ],
        bullets: [
          'Bypassing anti-spam rate limits or flooding posts, comments, likes, messages, or reports.',
          'Circumventing user blocks with alternate accounts or abusing the report system (a 10-minute per-target cooldown is enforced in Vibely rules).',
          'Automated scraping, unauthorized vulnerability testing, or attempting to bypass zasady bezpieczeństwa Vibely.',
        ],
      },
      {
        id: 'liability',
        title: '06. Responsibility, Moderation & Termination',
        paragraphs: [
          'Each user is responsible for the content they publish and messages they send. Vibely is not responsible for user-generated content prior to receiving notice of a violation and taking moderation action.',
          'Verified moderators and administrators may limit visibility, hide content, issue warnings, restrict features, or suspend accounts that violate these Terms or Community Guidelines.',
          'The service is provided as-is without commercial SLA warranties. You may stop using Vibely and permanently delete your account at any time in Settings.',
        ],
      },
    ],
  },

  guidelines: {
    id: 'guidelines',
    kicker: 'Document 03 · Community Standards',
    title: 'Vibely Community Guidelines',
    lead: 'Clear expectations protecting kindness, privacy, lawful expression, and youth safety across every Vibely feed, clip, comment, and conversation.',
    reviewScope:
      'Aligned directly with the moderation actions, reporting reasons, and Youth Safe Mode controls built into Vibely.',
    sections: [
      {
        id: 'no-harassment',
        title: '01. No Harassment, Threats, or Bullying',
        paragraphs: [
          'Vibely is designed as a calm creative space. Targeted intimidation, ridicule, threats, or coordinated piling-on are not allowed.',
        ],
        bullets: [
          'Respect blocks: do not use secondary accounts to contact or follow someone who blocked you.',
          'Threats of violence, wishing harm, and persistent abusive replies are strictly prohibited.',
        ],
      },
      {
        id: 'no-discrimination',
        title: '02. No Discrimination or Hate Speech',
        paragraphs: [
          'Attacks, slurs, or dehumanizing statements targeting individuals or groups are never welcome.',
        ],
        bullets: [
          'Do not promote hatred or discrimination based on race, ethnicity, nationality, religion, gender, gender identity, sexual orientation, disability, or age.',
          'Respectful disagreement is fine; demeaning or excluding people is not.',
        ],
      },
      {
        id: 'no-dangerous-content',
        title: '03. No Dangerous Content & Youth Protection',
        paragraphs: [
          'Protecting the physical and mental wellbeing of members—especially younger users—is non-negotiable.',
        ],
        bullets: [
          'Never post content encouraging or instructing self-harm, suicide, eating disorders, violence, or illegal dangerous acts.',
          'Zero tolerance for any form of minor exploitation, grooming, or sexualization.',
          'When crisis-related patterns appear, Vibely surfaces supportive helpline resources (116 111, 116 123, 988, 112).',
        ],
      },
      {
        id: 'no-spam',
        title: '04. No Spamming, Scams, or Manipulation',
        paragraphs: [
          'Keep feeds and conversations genuine and free from deceptive links or repetitive noise.',
        ],
        bullets: [
          'Do not mass-post duplicate content, phishing links, fake giveaways, or deceptive financial schemes.',
          'Do not attempt to evade rate limits or weaponize false reports against people you simply disagree with.',
        ],
      },
      {
        id: 'no-privacy-violations',
        title: '05. No Privacy Violations',
        paragraphs: [
          'Every member controls their own personal boundaries and private communications.',
        ],
        bullets: [
          'No doxxing: never publish someone else’s home address, phone number, private email, ID documents, or school/workplace without permission.',
          'Do not share private message screenshots to humiliate, blackmail, or harass another person.',
        ],
      },
      {
        id: 'no-unauthorized-rights',
        title: '06. Do Not Publish Materials Without Rights',
        paragraphs: [
          'Respect fellow creators by uploading only original work or content you are licensed or authorized to share.',
          'Do not strip creator attribution or misrepresent someone else’s work as your own.',
        ],
      },
      {
        id: 'clear-moderation',
        title: '07. Clear Moderation Principles',
        paragraphs: [
          'Safety actions in Vibely follow transparent, predictable steps:',
        ],
        bullets: [
          'Local deterministic rules and interaction rate limits provide baseline spam/safety screening without misleading AI moderation claims.',
          'Private user reports go exclusively to verified human moderators and administrators.',
          'Proportionate outcomes include marking content “limited” (collapsed behind a caution veil and hidden in Youth Safe Mode), “hidden”, issuing an account warning, or banning accounts for severe or repeated harm.',
          'Moderation actions are recorded in the moderation audit log and communicated via system notifications.',
        ],
      },
    ],
  },

  about: {
    id: 'about',
    kicker: 'Document 04 · Platform Vision & Architecture',
    title: 'About Vibely',
    lead: 'Vibely is a calm, mood-centered creative community for sharing visual notes, thoughts, and short VibeClips without intrusive ads or manipulative engagement traps.',
    reviewScope:
      'Describes only verified product capabilities and architecture—without fabricated company history, team bios, or fake certifications.',
    sections: [
      {
        id: 'idea',
        title: '01. Our Approach: “Find your vibe.”',
        paragraphs: [
          'Many social platforms reward outrage, urgency, and endless distraction. Vibely focuses on intentional pacing: mood-based discovery, quiet reading and media spaces, and practical user control over privacy and safety.',
          'Activity notifications reflect real community actions without manipulative “come back now” nudges, and accessibility preferences such as reduced motion, high contrast, and text scaling are built directly into Settings.',
        ],
      },
      {
        id: 'core-spaces',
        title: '02. Core Platform Spaces',
        paragraphs: [
          'Vibely brings together focused social features in one cohesive experience:',
        ],
        bullets: [
          'Home & Add Reel: follow creators you choose, search user profiles, share statuses, and publish 9:16 reels from your gallery.',
          'VibeClips: full-screen vertical reels personalized by your watch history while respecting account privacy and blocks.',
          'Activity & Messages: grouped notifications and private participant-only 1:1 conversations.',
          'Settings & Safety Center: full control over appearance, PL/EN language, privacy, notifications, JSON data export, account deletion, blocking, reporting, and verified moderation.',
        ],
      },
      {
        id: 'architecture',
        title: '03. Transparent Architecture',
        paragraphs: [
          'Built with React, TypeScript, and Tailwind CSS with dual-theme light/dark support and full Polish and English localization.',
          'Powered by system konta Vibely and Vibely with strict server-enforced server security rules with honest deterministic safety screening rather than exaggerated AI claims.',
        ],
      },
      {
        id: 'project-status',
        title: '04. Project Readiness Notice',
        paragraphs: [
          'Vibely is engineered as a complete Firebase-backed social application. Before launching commercially to the public, the operator should finalize legal entity details and have legal counsel review all policy drafts.',
        ],
      },
    ],
  },

  safety: {
    id: 'safety',
    kicker: 'Document 05 · Member & Youth Protection',
    title: 'Vibely Safety Center',
    lead: 'An overview of how Vibely protects members through bidirectional blocking, private reporting, Youth Safe Mode, anti-spam limits, and server-verified moderation.',
    reviewScope:
      'Signed-in users can open the interactive Safety Center (/safety) to manage blocked accounts, track private reports, or access verified moderation tools.',
    sections: [
      {
        id: 'safety-pillars',
        title: '01. Multi-Layer Protection Across Every View',
        paragraphs: [
          'Safety controls are integrated across Home, VibeClips, comments, profiles, and direct messages.',
        ],
        bullets: [
          'Bidirectional blocking: blocking someone removes their posts, clips, comments, search appearances, and direct message access in both directions.',
          'Private 6-target reporting: report posts, clips, comments, profiles, messages, or security issues with structured reasons, optional context, and confirmation receipts.',
          'Report abuse prevention: Vibely rules enforce a 10-minute cooldown before the same target can be reported again by the same account.',
          'Anti-spam rate limits: sliding-window limits and duplicate detection protect against rapid-fire posting, commenting, reactions, and messaging.',
        ],
      },
      {
        id: 'youth-protection',
        title: '02. Youth Protection & Youth Safe Mode',
        paragraphs: [
          'Onboarding requires users to be at least 16 years old, while Youth Safe Mode adds extra guardrails for younger or safety-conscious users.',
        ],
        bullets: [
          'Strict filtering: when Youth Safe Mode is enabled, content marked “limited” by moderators is removed from view completely instead of showing a reveal toggle.',
          'Stranger DM reminder: direct message threads with accounts you do not follow display a calm reminder not to share personal contact info.',
          'Respectful notifications: no manipulative retention pings.',
        ],
      },
      {
        id: 'honest-screening',
        title: '03. Honest Content Screening Disclosure',
        paragraphs: [
          'Vibely uses local deterministic pattern rules and rate limits alongside verified human review. We never make false claims about AI moderation.',
        ],
        callout: {
          title: 'Crisis Support Resources',
          body: 'If you or someone you know is going through a crisis or immediate danger, please reach out for free, confidential help: 116 111 (Youth Helpline in Poland/EU), 116 123 (Adult Crisis Helpline in Poland/UK), 988 (Suicide & Crisis Lifeline in US/Canada), or 112 / local emergency services.',
          tone: 'caution',
        },
      },
      {
        id: 'verified-moderation',
        title: '04. Server-Verified Moderation & Security Issues',
        paragraphs: [
          'Moderation queue access and role assignments are enforced directly in server security rules by verifying email confirmation plus verified staff records—never solely through client-side UI checks.',
          'Members can also submit “security_issue” reports in the Safety Center to flag account compromise concerns or technical vulnerabilities privately.',
        ],
      },
    ],
  },

  'data-policy': {
    id: 'data-policy',
    kicker: 'Document 06 · Technical Data Map',
    title: 'Vibely Data Policy',
    lead: 'Technical breakdown of data categories, server security rules boundaries, browser storage usage, media handling, and user data controls.',
    reviewScope:
      'Technical transparency companion designed to support GDPR compliance review.',
    sections: [
      {
        id: 'firestore-map',
        title: '01. Vibely Collections Overview',
        paragraphs: [
          'Vibely separates public social records from private user and moderation records across dedicated Vibely collections:',
        ],
        facts: [
          {
            label: 'users & private/info',
            value: 'Profile metadata (display name, @handle, avatar, bio, privacy, safety status) plus an isolated owner-only subcollection storing email or phone contact metadata.',
          },
          {
            label: 'usernames',
            value: 'Minimal handle reservation index enabling availability checks without exposing personal profile details.',
          },
          {
            label: 'posts, clips, comments',
            value: 'User posts, VibeClips, and comments including visibility settings and moderationStatus.',
          },
          {
            label: 'likes, clipVotes, follows, savedPosts, collections',
            value: 'Social interactions, saved items, and custom user collections.',
          },
          {
            label: 'conversations & messages',
            value: '1:1 direct message threads accessible strictly to conversation participants.',
          },
          {
            label: 'userSettings, blockedUsers, notifications',
            value: 'Owner-only settings (theme, language, privacy, Youth Safe Mode), bidirectional blocks, and activity notifications.',
          },
          {
            label: 'reports, reportLocks, moderation, moderators, admins',
            value: 'Private reports, 10-minute duplicate report locks, immutable moderation audit logs, and server-verified staff role records.',
          },
        ],
      },
      {
        id: 'access-control',
        title: '02. Access Control Boundaries',
        paragraphs: [
          'Every read and write request is validated by server security rules before data is returned or persisted:',
        ],
        bullets: [
          'Default-deny baseline: any path not explicitly permitted is denied.',
          'Owner isolation: userSettings, savedPosts, blockedUsers, and private/info can only be read by the account owner.',
          'Participant & reporter isolation: messages are readable only by thread participants; reports are readable only by the reporter and verified staff.',
          'Field protection: post authors cannot overwrite moderator-assigned moderationStatus fields.',
        ],
      },
      {
        id: 'browser-storage',
        title: '03. Browser Storage (localStorage)',
        paragraphs: [
          'Browser storage is used strictly for functional preferences and anti-spam timers:',
        ],
        bullets: [
          'Theme, accent color, selected language (PL/EN), and accessibility settings (reduced motion, high contrast, font scale).',
          'Short-lived rate-limit timestamps used to enforce anti-spam cooldowns.',
          'Zero third-party advertising cookies or behavioral tracking beacons.',
        ],
      },
      {
        id: 'media-spark',
        title: '04. Media Handling for Photos & Media',
        paragraphs: [
          'To avoid paid billing requirements, uploaded images and avatars are validated and resized/compressed locally in the browser before persistence.',
          'If a chmura plików Vibely bucket is configured, verified accounts can store images there within size limits; otherwise, compressed images are saved safely with the Vibely record.',
        ],
      },
      {
        id: 'export-retention',
        title: '05. Export, Correction, Retention & Erasure',
        paragraphs: [
          'Signed-in users can export their account data as JSON, edit profile/privacy records, or trigger permanent account deletion from Settings.',
          'Legal review note: exact retention windows for closed reports and moderation audit logs (needed for safety accountability under GDPR legitimate-interest rules) should be confirmed by legal counsel.',
        ],
      },
    ],
  },

  copyright: {
    id: 'copyright',
    kicker: 'Document 07 · Intellectual Property',
    title: 'Vibely Copyright Policy',
    lead: 'Explains creator ownership, the limited license granted when sharing content on Vibely, prohibited uploads, and how to report copyright infringement.',
    reviewScope:
      'Draft intellectual property policy prepared for legal adaptation (EU/Polish copyright law and DMCA-style takedown procedures if applicable).',
    sections: [
      {
        id: 'ownership',
        title: '01. Creator Ownership',
        paragraphs: [
          'Creators retain ownership of the original posts, photography, illustrations, and VibeClips they share on Vibely. Publishing on Vibely does not transfer ownership of your copyright.',
        ],
      },
      {
        id: 'platform-license',
        title: '02. Limited Operational License',
        paragraphs: [
          'To host, compress/format for responsive screens, and display your content according to the visibility scope you selected, you grant Vibely a limited, non-exclusive, royalty-free technical license solely to operate the service.',
          'This license ends when you remove the content or delete your account (subject to reasonable technical cleanup and any legally required preservation reviewed by counsel).',
        ],
      },
      {
        id: 'prohibited-materials',
        title: '03. Content You May Not Upload Without Permission',
        paragraphs: [
          'Unless you own the rights, hold a valid license, or rely on a clear statutory exception under applicable law, do not upload:',
        ],
        bullets: [
          'Third-party photographs, artwork, music, video clips, or written works copied without permission.',
          'Works with creator credits or watermarks stripped to disguise the source.',
          'Protected trademarks used in a way that misleads others about authorship or endorsement.',
        ],
      },
      {
        id: 'reporting-infringement',
        title: '04. Reporting Copyright Infringement',
        paragraphs: [
          'If you encounter content on Vibely that infringes your copyright or another creator’s rights, use the built-in Report button on any post, VibeClip, comment, or profile and choose the “Copyright infringement” reason.',
          'Reports enter the private moderation queue so verified staff can review and hide infringing material.',
        ],
        facts: [
          {
            label: 'External Rights-Holder / DMCA Contact',
            value: '[Dedicated copyright notice email/form — to be completed after legal review]',
          },
          {
            label: 'Helpful Details to Include',
            value: 'Direct content ID/location, description of the original copyrighted work, and confirmation of ownership or authorization.',
          },
        ],
      },
      {
        id: 'repeat-policy',
        title: '05. Repeat Infringers & Legal Exceptions',
        paragraphs: [
          'Accounts with repeated, confirmed copyright violations may receive warnings, visibility restrictions, or suspension.',
          'Quotation & fair-use note: statutory exceptions (such as quotation, parody, or educational fair dealing) depend on local copyright law. Formal takedown and counter-notice procedures should be finalized with legal counsel before commercial operation.',
        ],
      },
    ],
  },
};

export function getInfoDocument(
  docId: InfoDocId,
  language: AppLanguage
): InfoDocumentContent {
  return language === 'pl' ? PL_DOCS[docId] : EN_DOCS[docId];
}
