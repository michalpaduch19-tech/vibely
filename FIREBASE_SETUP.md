# Instrukcja konfiguracji Firebase dla właściciela projektu Vibely

## 1. Połączenie i nazwa projektu Firebase
Konfiguracja klienta znajduje się w pliku `firebase-applet-config.json` w katalogu głównym projektu, a zainicjalizowane usługi SDK (`app`, `auth`, `db`, `storage`) są udostępnione w `src/services/firebase/client.ts`.
- **Project ID (niezmienny identyfikator Google Cloud):** `promising-rex-5drm3`
- **Firestore Database ID:** `ai-studio-vibespace-cc005312-0de8-4b44-8a0c-5ce788c1f217`
- **Storage Bucket:** `promising-rex-5drm3.firebasestorage.app`
- **Nazwa wyświetlana projektu w Firebase Console:** aby zmienić nazwę widoczną w konsoli na **Vibely**, otwórz **Firebase Console → Ustawienia projektu (ikona koła zębatego) → Ogólne → Nazwa projektu → edytuj na `Vibely`**.

Reguły **Cloud Firestore (`firestore.rules`)** zostały zwalidowane ESLintem i wdrożone do projektu.

---

## 2. Konfiguracja Firebase Authentication (Google, Apple, SMS / Telefon, Email/Password)
Aplikacja obsługuje w kodzie wszystkie cztery metody logowania (`signInWithPopup` + automatyczny fallback `signInWithRedirect`, weryfikację SMS z reCAPTCHA oraz Email/Hasło). Aby każda z nich działała produkcyjnie, skonfiguruj je w **Firebase Console → Authentication**:

1. **Autoryzowane domeny (`Authentication → Settings → Authorized domains`)**:
   Dodaj obie domeny aplikacji:
   - `ais-dev-uas5ezeghpjynfsewkezwj-1016149067084.europe-west2.run.app`
   - `ais-pre-uas5ezeghpjynfsewkezwj-1016149067084.europe-west2.run.app`
2. **Google (`Authentication → Sign-in method → Google`)**:
   Włącz dostawcę, ustaw nazwę publiczną projektu na **Vibely** i wybierz adres e-mail pomocy technicznej.
3. **Apple (`Authentication → Sign-in method → Apple`)**:
   - Włącz dostawcę **Apple**.
   - W Apple Developer Portal utwórz **App ID** z włączonym *Sign in with Apple*, a następnie **Services ID**, **Key (.p8)** oraz skopiuj **Team ID** i **Key ID**.
   - W **Services ID → Return URLs** wklej adres callback z Firebase: `https://promising-rex-5drm3.firebaseapp.com/__/auth/handler`.
   - Wklej dane w Firebase Console i zapisz.
4. **Telefon / SMS (`Authentication → Sign-in method → Phone`)**:
   - Włącz dostawcę **Phone**.
   - Do testów bez zużywania limitu SMS możesz dodać numery testowe w sekcji *Phone numbers for testing* (np. `+48501234567` z kodem `123456`).
   - Do wysyłania prawdziwych SMS-ów do użytkowników w Europie/Polsce włącz obsługę odpowiednich regionów w **Authentication → Settings → SMS region policy** i upewnij się, że projekt ma aktywny plan **Blaze** (wymagany dla produkcyjnego limitu SMS).
5. **Email / Password (`Authentication → Sign-in method → Email/Password`)**:
   Włącz przełącznik **Email/Password** i zapisz zmiany. Po rejestracji aplikacja automatycznie wysyła link weryfikacyjny (`sendEmailVerification`).

---

## 3. Wdrożenie reguł Firebase Storage (`storage.rules`)
Plik `storage.rules` zabezpiecza katalogi:
- `users/{userId}/avatar/{fileName}`
- `posts/{userId}/{postId}/{fileName}`
- `clips/{userId}/{clipId}/{fileName}`

Aby wdrożyć reguły Storage:
```bash
npm install -g firebase-tools
firebase login
firebase use promising-rex-5drm3
firebase deploy --only storage
```
Alternatywnie możesz wkleić zawartość pliku `storage.rules` bezpośrednio w **Firebase Console -> Storage -> Rules -> Publish**.

---

## 4. Opcjonalna aktywacja Firebase App Check (reCAPTCHA v3)
Aplikacja wspiera **Firebase App Check**, jeśli zostanie podany klucz witryny reCAPTCHA v3:
1. W **Firebase Console -> App Check** zarejestruj aplikację webową za pomocą **reCAPTCHA v3** i skopiuj Site Key.
2. Ustaw zmienną środowiskową `VITE_FIREBASE_APPCHECK_SITE_KEY` (nigdy nie umieszczaj prywatnego klucza secret key w plikach frontendu).

---

## 5. Struktura kolekcji Cloud Firestore
Wszystkie 17 kolekcji jest opisanych w `firebase-blueprint.json` i zabezpieczonych w `firestore.rules`:
- `usernames` (atomowa rezerwacja unikalnych nazw użytkowników `@username`)
- `users` (w tym `avatarPreset`, `ageConfirmed`, `termsAcceptedAt`, `privacyAcceptedAt`) + `users/{userId}/private/info` (separacja PII, brak haseł w bazie)
- `posts`, `comments`, `likes`
- `follows`, `followRequests`
- `notifications`, `savedPosts`, `collections`
- `clips`, `clipVotes`
- `conversations`, `messages`
- `reports`, `moderation` (dostęp wyłącznie dla administratora)
- `userSettings` (dostęp wyłącznie dla właściciela: motyw, język, prywatność, wiadomości, powiadomienia)
