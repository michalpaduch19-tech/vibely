# Migracja Vibely z Firebase na własny serwer VPS (Mikrus)

Aplikacja jest przygotowana na bezpieczne, stopniowe przejście z Firebase na własny serwer VPS (np. Mikrus z PostgreSQL + lokalnym storage plików + Node.js/Express).

## 1. Co zostało już przygotowane w kodzie
- `vps/schema.sql` — kompletny schemat PostgreSQL 16 (`users`, `posts`, `clips`, `clip_comments`, `clip_polls`, `follows`, `follow_requests`, `moments`, `conversations`, `messages`, `notifications`, `push_subscriptions`, `reports`, `media_files`, `refresh_tokens`).
- `vps/docker-compose.yml`, `vps/Dockerfile`, `vps/Caddyfile`, `vps/.env.vps.example` — gotowy stack (PostgreSQL 16 + Vibely Node.js + automatyczne HTTPS Caddy + stały wolumen `/var/lib/vibely/uploads`).
- `vps/scripts/export-firestore.mjs` — skrypt eksportu wszystkich kolekcji z Firestore do JSON.
- `server/vpsDatabase.ts`, `server/vpsAuthRoutes.ts`, `server/vpsMediaRoutes.ts`, `server/vpsDataRoutes.ts` — działające endpointy `/api/vps/auth/*`, `/api/vps/media/*`, `/uploads/*`, `/api/vps/health`, `/api/vps/clips`, `/api/vps/posts`, `/api/vps/follow-requests`, `/api/vps/users/search`, `/api/vps/notifications`.
- `src/services/backend/config.ts`, `src/services/backend/types.ts`, `src/services/backend/vpsClient.ts` — przełącznik `VITE_BACKEND_PROVIDER=firebase|vps` i klient HTTP z automatycznym odświeżaniem JWT.
- `GET /api/backend/mode` — informacja o aktywnym trybie backendu.

**Uruchomienie na VPS Mikrus (po skopiowaniu repozytorium na serwer):**
```bash
cp vps/.env.vps.example vps/.env.vps
# Uzupełnij DOMAIN, APP_URL, POSTGRES_PASSWORD, DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET
docker compose -f vps/docker-compose.yml --env-file vps/.env.vps up -d --build
```
Po uruchomieniu sprawdź `https://twojadomena.pl/api/vps/health` (powinno zwrócić `"database": "connected"`).

Obecnie w podglądzie AI Studio domyślnym trybem pozostaje `firebase` (ponieważ nie podano jeszcze adresu ani poświadczeń działającego serwera Mikrus VPS).

## 2. Zalecany stos na Mikrus VPS
1. **Baza danych**: PostgreSQL 16 (kolekcje Firestore mapowane na tabele: `users`, `posts`, `clips`, `clip_polls`, `clip_comments`, `follows`, `follow_requests`, `moments`, `conversations`, `messages`, `notifications`, `reports`, `push_subscriptions`).
2. **Pliki multimedialne (zdjęcia/wideo/audio)**: katalog na dysku `/var/lib/vibely/uploads` serwowany przez Nginx/Caddy z cache `Cache-Control: public, max-age=31536000, immutable` (opcjonalnie S3-compatible MinIO / Cloudflare R2).
3. **Autoryzacja**: JWT (access + refresh token w ciasteczku `HttpOnly; Secure; SameSite=Lax`) z haszowaniem haseł Argon2id / bcrypt + weryfikacja e-mail przez SMTP (`server/emailService.ts`).
4. **Realtime (czat, powiadomienia, status online)**: WebSockets (`ws` / Socket.io) lub Server-Sent Events (SSE) w tym samym procesie `server.ts`.
5. **Powiadomienia Push**: te same klucze VAPID (`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`) — `public/firebase-messaging-sw.js` działa standardowo z W3C Web Push bez Firebase!
6. **Reverse proxy i HTTPS**: Caddy (automatyczny certyfikat Let's Encrypt) lub Nginx + Certbot kierujący ruch na port `3000`.

## 3. Jak przeprowadzić przełączenie krok po kroku
1. **Przygotuj serwer Mikrus**:
   - Zainstaluj Node.js 20+, PostgreSQL 16 i Caddy/Nginx.
   - Utwórz katalog uploadów: `mkdir -p /var/lib/vibely/uploads && chmod 750 /var/lib/vibely/uploads`.
2. **Skonfiguruj `.env` na VPS** na podstawie `.env.example`:
   - Ustaw `BACKEND_PROVIDER=vps`, `VITE_BACKEND_PROVIDER=vps`.
   - Ustaw `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `APP_URL`, `VITE_VPS_API_URL`, `VITE_VPS_MEDIA_URL`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`.
3. **Eksport danych z Firebase**:
   - Wyeksportuj kolekcje Firestore do JSON (skrypt z `firebase-admin`) oraz pobierz pliki z Firebase Storage do `/var/lib/vibely/uploads`.
   - Zaimportuj JSON do tabel PostgreSQL (zachowując oryginalne `id` / `uid`, aby nie zerwać linków i relacji).
4. **Wdrożenie backendu i frontendu**:
   - `npm ci && npm run build`
   - Uruchom proces przez `systemd` lub `pm2` (`NODE_ENV=production node server.ts` / skompilowany JS).
5. **Przełączenie DNS**:
   - Skieruj domenę na IPv4/IPv6 serwera Mikrus w Cloudflare / panelu DNS i zweryfikuj logowanie, publikację rolek, prośby o obserwowanie, czat oraz Web Push.
