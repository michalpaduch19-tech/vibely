import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface EmojiCategory {
  id: string;
  labelPl: string;
  labelEn: string;
  icon: string;
  emojis: Array<{ e: string; k: string }>;
}

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    labelPl: 'Buźki',
    labelEn: 'Smileys',
    icon: '😀',
    emojis: [
      { e: '😀', k: 'smile happy grinning usmiech szczesliwy' },
      { e: '😃', k: 'happy joy smiley radosc' },
      { e: '😄', k: 'grin happy smile smiech' },
      { e: '😁', k: 'beam grin smile zeby' },
      { e: '😆', k: 'laugh xd haha smiech' },
      { e: '😅', k: 'sweat smile relief ulga pot' },
      { e: '🤣', k: 'rofl lol laugh turlam smiech' },
      { e: '😂', k: 'joy lol tears laugh placze ze smiechu' },
      { e: '🙂', k: 'slight smile ok lekki usmiech' },
      { e: '🙃', k: 'upside down irony sarkazm' },
      { e: '😉', k: 'wink oczko' },
      { e: '😊', k: 'blush warm smile rumieniec' },
      { e: '😇', k: 'angel halo aniol' },
      { e: '🥰', k: 'love hearts adorable milosc zakochany' },
      { e: '😍', k: 'heart eyes love zakochany' },
      { e: '🤩', k: 'star struck wow gwiazdki' },
      { e: '😘', k: 'kiss blow calus buziak' },
      { e: '😗', k: 'kiss buziak' },
      { e: '😚', k: 'kiss blush buziak' },
      { e: '😋', k: 'yum delicious mniam' },
      { e: '😛', k: 'tongue jezyk' },
      { e: '😜', k: 'wink tongue jezyk' },
      { e: '🤪', k: 'crazy goofy szalony' },
      { e: '😝', k: 'squint tongue' },
      { e: '🤑', k: 'money rich kasa pieniadze' },
      { e: '🤗', k: 'hug przytul' },
      { e: '🤭', k: 'oops giggle' },
      { e: '🤫', k: 'shh quiet cicho' },
      { e: '🤔', k: 'think hmm mysle' },
      { e: '🤐', k: 'zipper secret tajemnica' },
      { e: '🤨', k: 'skeptic eyebrow podejrzliwy' },
      { e: '😐', k: 'neutral meh obojetny' },
      { e: '😑', k: 'expressionless' },
      { e: '😶', k: 'silent speechless' },
      { e: '😏', k: 'smirk usmieszek' },
      { e: '😒', k: 'unamused znudzony' },
      { e: '🙄', k: 'eyeroll oczy przewraca' },
      { e: '😬', k: 'grimace awkward grymas' },
      { e: '😮‍💨', k: 'exhale relief uff' },
      { e: '😔', k: 'pensive sad smutny' },
      { e: '😪', k: 'sleepy senny' },
      { e: '😴', k: 'sleep zzz spanie' },
      { e: '😷', k: 'mask sick maska' },
      { e: '🤒', k: 'fever sick chory' },
      { e: '🤕', k: 'bandage hurt' },
      { e: '🤢', k: 'nausea sick ble' },
      { e: '🤮', k: 'vomit ble' },
      { e: '🤧', k: 'sneeze kichanie' },
      { e: '🥵', k: 'hot goraco' },
      { e: '🥶', k: 'cold zimno' },
      { e: '🥴', k: 'woozy dizzy' },
      { e: '😵', k: 'dizzy' },
      { e: '🤯', k: 'mind blown explode szok' },
      { e: '🤠', k: 'cowboy kowboj' },
      { e: '🥳', k: 'party celebrate impreza' },
      { e: '🥸', k: 'disguise' },
      { e: '😎', k: 'cool sunglasses okulary' },
      { e: '🤓', k: 'nerd glasses kujon' },
      { e: '🧐', k: 'monocle detective' },
      { e: '😕', k: 'confused' },
      { e: '😟', k: 'worried zmartwiony' },
      { e: '🙁', k: 'frown sad' },
      { e: '😮', k: 'wow open mouth surprise zaskoczony' },
      { e: '😯', k: 'hushed surprise' },
      { e: '😲', k: 'astonished shock' },
      { e: '😳', k: 'flushed embarrassed' },
      { e: '🥺', k: 'pleading puppy prosze' },
      { e: '🥹', k: 'holding back tears wzruszony' },
      { e: '😦', k: 'frowning open' },
      { e: '😨', k: 'fear scared strach' },
      { e: '😰', k: 'anxious sweat' },
      { e: '😥', k: 'sad relief' },
      { e: '😢', k: 'cry sad tear smutny placz' },
      { e: '😭', k: 'sob cry loud placz' },
      { e: '😱', k: 'scream shock krzyk' },
      { e: '😖', k: 'confounded' },
      { e: '😣', k: 'persevere' },
      { e: '😞', k: 'disappointed zawiedziony' },
      { e: '😓', k: 'downcast sweat' },
      { e: '😩', k: 'weary tired zmeczony' },
      { e: '😫', k: 'tired exhausted' },
      { e: '🥱', k: 'yawn ziewanie' },
      { e: '😤', k: 'triumph steam foch' },
      { e: '😡', k: 'rage angry zly wsciekly' },
      { e: '😠', k: 'angry mad zly' },
      { e: '🤬', k: 'cursing swear' },
      { e: '😈', k: 'devil smiling diabel' },
      { e: '💀', k: 'skull dead czaszka' },
      { e: '☠️', k: 'skull crossbones' },
      { e: '💩', k: 'poop kupa' },
      { e: '🤡', k: 'clown klaun' },
      { e: '👻', k: 'ghost duch' },
      { e: '👽', k: 'alien kosmita' },
      { e: '🤖', k: 'robot' },
    ],
  },
  {
    id: 'hearts',
    labelPl: 'Serca',
    labelEn: 'Hearts',
    icon: '❤️',
    emojis: [
      { e: '❤️', k: 'red heart love serce milosc' },
      { e: '🧡', k: 'orange heart pomaranczowe' },
      { e: '💛', k: 'yellow heart zolte' },
      { e: '💚', k: 'green heart zielone' },
      { e: '💙', k: 'blue heart niebieskie' },
      { e: '💜', k: 'purple heart violet fioletowe vibely' },
      { e: '🖤', k: 'black heart czarne' },
      { e: '🤍', k: 'white heart biale' },
      { e: '🤎', k: 'brown heart brazowe' },
      { e: '🩷', k: 'pink heart rozowe' },
      { e: '🩵', k: 'light blue heart' },
      { e: '💔', k: 'broken heart zlamane' },
      { e: '❤️‍🔥', k: 'fire heart plonace' },
      { e: '❤️‍🩹', k: 'mending heart' },
      { e: '💕', k: 'two hearts dwa serca' },
      { e: '💞', k: 'revolving hearts' },
      { e: '💓', k: 'beating heart' },
      { e: '💗', k: 'growing heart' },
      { e: '💖', k: 'sparkling heart' },
      { e: '💘', k: 'cupid arrow' },
      { e: '💝', k: 'ribbon gift heart' },
      { e: '💟', k: 'heart decoration' },
      { e: '❣️', k: 'heart exclamation' },
      { e: '💌', k: 'love letter list' },
      { e: '💋', k: 'kiss mark pocalunek' },
      { e: '💯', k: 'hundred 100 perfect' },
      { e: '💢', k: 'anger' },
      { e: '💥', k: 'boom collision wybuch' },
      { e: '💫', k: 'dizzy star gwiazdka' },
      { e: '✨', k: 'sparkles shine magic blysk' },
      { e: '⚡', k: 'lightning bolt piorun' },
      { e: '🔥', k: 'fire lit hot ogien' },
      { e: '🌟', k: 'glowing star gwiazda' },
    ],
  },
  {
    id: 'gestures',
    labelPl: 'Gesty',
    labelEn: 'Gestures',
    icon: '👍',
    emojis: [
      { e: '👍', k: 'thumbs up like ok dobrze' },
      { e: '👎', k: 'thumbs down dislike zle' },
      { e: '👌', k: 'ok hand spoko' },
      { e: '🤌', k: 'pinched fingers chef' },
      { e: '✌️', k: 'peace victory pokoj' },
      { e: '🤞', k: 'crossed fingers luck trzymam kciuki' },
      { e: '🫰', k: 'finger heart' },
      { e: '🤟', k: 'love you rock' },
      { e: '🤘', k: 'rock metal' },
      { e: '🤙', k: 'call me shaka' },
      { e: '👈', k: 'point left' },
      { e: '👉', k: 'point right' },
      { e: '👆', k: 'point up' },
      { e: '👇', k: 'point down' },
      { e: '☝️', k: 'index up' },
      { e: '👋', k: 'wave hello bye czesc' },
      { e: '🤚', k: 'raised back hand' },
      { e: '🖐️', k: 'hand splayed' },
      { e: '✋', k: 'raised hand stop' },
      { e: '👏', k: 'clap bravo brawo' },
      { e: '🙌', k: 'raised hands hura' },
      { e: '🫶', k: 'heart hands rece serce' },
      { e: '👐', k: 'open hands' },
      { e: '🤲', k: 'palms up' },
      { e: '🤝', k: 'handshake deal zgoda' },
      { e: '🙏', k: 'pray thanks please dzieki prosze' },
      { e: '✍️', k: 'writing' },
      { e: '💪', k: 'muscle strong sila biceps' },
      { e: '🦾', k: 'robot arm' },
      { e: '🫡', k: 'salute salut' },
      { e: '✊', k: 'fist piesc' },
      { e: '👊', k: 'punch bump zolwik' },
      { e: '👀', k: 'eyes look oczy' },
      { e: '👁️', k: 'eye oko' },
      { e: '🧠', k: 'brain mozg' },
      { e: '👑', k: 'crown king queen korona' },
      { e: '💎', k: 'gem diamond diament' },
    ],
  },
  {
    id: 'celebration',
    labelPl: 'Zabawa',
    labelEn: 'Fun',
    icon: '🎉',
    emojis: [
      { e: '🎉', k: 'party popper confetti impreza' },
      { e: '🎊', k: 'confetti ball' },
      { e: '🎈', k: 'balloon balon' },
      { e: '🎁', k: 'gift present prezent' },
      { e: '🎂', k: 'birthday cake tort' },
      { e: '🥂', k: 'champagne cheers toast' },
      { e: '🍻', k: 'beer cheers piwo' },
      { e: '☕', k: 'coffee kawa' },
      { e: '🍕', k: 'pizza' },
      { e: '🍔', k: 'burger' },
      { e: '🍟', k: 'fries frytki' },
      { e: '🌮', k: 'taco' },
      { e: '🍣', k: 'sushi' },
      { e: '🍩', k: 'donut paczek' },
      { e: '🍦', k: 'ice cream lody' },
      { e: '🍓', k: 'strawberry truskawka' },
      { e: '🏆', k: 'trophy win puchar' },
      { e: '🥇', k: 'gold medal zloto' },
      { e: '⚽', k: 'soccer football pilka' },
      { e: '🏀', k: 'basketball koszykowka' },
      { e: '🎮', k: 'game controller gry' },
      { e: '🎵', k: 'music note muzyka' },
      { e: '🎶', k: 'music notes' },
      { e: '🎧', k: 'headphones sluchawki' },
      { e: '🎬', k: 'clapper movie film' },
      { e: '📸', k: 'camera photo aparat' },
      { e: '🚀', k: 'rocket launch rakieta' },
      { e: '✈️', k: 'airplane travel samolot' },
      { e: '🚗', k: 'car auto' },
      { e: '🏖️', k: 'beach vacation plaza' },
      { e: '🌈', k: 'rainbow tecza' },
      { e: '☀️', k: 'sun slonce' },
      { e: '🌙', k: 'moon ksiezyc' },
      { e: '⭐', k: 'star gwiazda' },
      { e: '🌹', k: 'rose roza' },
      { e: '🌸', k: 'flower blossom kwiat' },
      { e: '🍀', k: 'clover luck koniczyna' },
      { e: '🐶', k: 'dog pies' },
      { e: '🐱', k: 'cat kot' },
      { e: '🦋', k: 'butterfly motyl' },
      { e: '🦄', k: 'unicorn jednorozec' },
      { e: '🐼', k: 'panda' },
    ],
  },
  {
    id: 'symbols',
    labelPl: 'Symbole',
    labelEn: 'Symbols',
    icon: '✅',
    emojis: [
      { e: '✅', k: 'check yes done ok' },
      { e: '❌', k: 'cross no nie' },
      { e: '❓', k: 'question pytanie' },
      { e: '❗', k: 'exclamation uwaga' },
      { e: '⚠️', k: 'warning' },
      { e: '🔔', k: 'bell notification dzwonek' },
      { e: '📌', k: 'pin pinezka' },
      { e: '📍', k: 'location pin' },
      { e: '💡', k: 'bulb idea pomysl' },
      { e: '💬', k: 'speech bubble komentarz' },
      { e: '💭', k: 'thought bubble' },
      { e: '🔒', k: 'lock private' },
      { e: '🔓', k: 'unlock' },
      { e: '🕒', k: 'clock time czas' },
      { e: '🇵🇱', k: 'poland polska flag' },
      { e: '🇪🇺', k: 'eu europe flag' },
      { e: '🇬🇧', k: 'uk flag' },
      { e: '🇩🇪', k: 'germany flag' },
      { e: '🇫🇷', k: 'france flag' },
      { e: '🇪🇸', k: 'spain flag' },
      { e: '🇮🇹', k: 'italy flag' },
      { e: '🇺🇦', k: 'ukraine flag' },
      { e: '🇳🇱', k: 'netherlands flag' },
      { e: '🇸🇪', k: 'sweden flag' },
      { e: '🇳🇴', k: 'norway flag' },
      { e: '🇨🇿', k: 'czech flag' },
      { e: '🇸🇰', k: 'slovakia flag' },
      { e: '🇦🇹', k: 'austria flag' },
      { e: '🇨🇭', k: 'switzerland flag' },
      { e: '🇵🇹', k: 'portugal flag' },
      { e: '🇬🇷', k: 'greece flag' },
      { e: '🇷🇴', k: 'romania flag' },
      { e: '🇭🇺', k: 'hungary flag' },
      { e: '🇮🇪', k: 'ireland flag' },
    ],
  },
];

interface EmojiReactionPickerProps {
  onSelect: (emoji: string) => void;
  onClose?: () => void;
  selectedEmoji?: string;
}

export function EmojiReactionPicker({
  onSelect,
  onClose,
  selectedEmoji,
}: EmojiReactionPickerProps) {
  const { language } = useLanguage();
  const isPl = language === 'pl';
  const [activeCategory, setActiveCategory] = useState<string>('smileys');
  const [search, setSearch] = useState('');

  const visibleEmojis = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return EMOJI_CATEGORIES.find((c) => c.id === activeCategory)?.emojis ?? [];
    }
    const results: Array<{ e: string; k: string }> = [];
    const seen = new Set<string>();
    for (const cat of EMOJI_CATEGORIES) {
      for (const item of cat.emojis) {
        if (!seen.has(item.e) && (item.k.includes(q) || item.e.includes(q))) {
          seen.add(item.e);
          results.push(item);
        }
      }
    }
    return results;
  }, [activeCategory, search]);

  return (
    <div
      className="w-[min(300px,calc(100vw-2rem))] rounded-2xl bg-[var(--vs-surface-elevated)] border border-[var(--vs-border-strong)] shadow-2xl overflow-hidden flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Search + Close */}
      <div className="p-2 flex items-center gap-1.5 border-b border-[var(--vs-border)]">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-[var(--vs-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isPl ? 'Szukaj emotki...' : 'Search emoji...'}
            className="w-full h-8 pl-8 pr-2 rounded-xl bg-[var(--vs-surface-subtle)] border border-[var(--vs-border)] text-xs text-[var(--vs-ink)] placeholder:text-[var(--vs-ink-muted)] focus:outline-none focus:border-[var(--vs-accent)]"
          />
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={isPl ? 'Zamknij' : 'Close'}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--vs-ink-muted)] hover:text-[var(--vs-ink)] hover:bg-[var(--vs-surface-subtle)] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Category tabs */}
      {!search.trim() && (
        <div className="flex items-center justify-around px-1 py-1 border-b border-[var(--vs-border)] bg-[var(--vs-surface-subtle)]/60">
          {EMOJI_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              title={isPl ? cat.labelPl : cat.labelEn}
              aria-label={isPl ? cat.labelPl : cat.labelEn}
              className={`w-9 h-7 rounded-lg flex items-center justify-center text-base transition-colors cursor-pointer ${
                activeCategory === cat.id
                  ? 'bg-[var(--vs-accent-soft)] ring-1 ring-[var(--vs-accent)]/60'
                  : 'hover:bg-[var(--vs-surface-subtle)] opacity-75 hover:opacity-100'
              }`}
            >
              {cat.icon}
            </button>
          ))}
        </div>
      )}

      {/* Emoji grid */}
      <div className="p-2 max-h-[210px] overflow-y-auto grid grid-cols-7 gap-1">
        {visibleEmojis.length === 0 ? (
          <p className="col-span-7 py-6 text-center text-xs text-[var(--vs-ink-muted)]">
            {isPl ? 'Brak wyników' : 'No emojis found'}
          </p>
        ) : (
          visibleEmojis.map((item) => (
            <button
              key={item.e}
              type="button"
              onClick={() => onSelect(item.e)}
              className={`w-9 h-9 rounded-xl flex items-center justify-center text-[20px] transition-transform hover:scale-125 active:scale-90 cursor-pointer ${
                selectedEmoji === item.e
                  ? 'bg-[var(--vs-accent-soft)] ring-1 ring-[var(--vs-accent)]'
                  : 'hover:bg-[var(--vs-surface-subtle)]'
              }`}
            >
              {item.e}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
