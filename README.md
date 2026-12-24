# Warcaby NBA

Klasyczne warcaby 8×8 w przeglądarce (bez backendu), w których pionki noszą oficjalne logotypy wszystkich **30 drużyn NBA**.

## Funkcje
- **30 drużyn NBA** (Wschód i Zachód) z lokalnymi logotypami SVG (`assets/logos/*.svg`) — działa w pełni offline.
- **2 tryby gry**:
  - **vs Komputer (AI)** — 3 poziomy trudności (Łatwy, Średni, Trudny — Minimax + Alpha-Beta).
  - **2 Graczy (hot-seat)** — na jednym ekranie.
- **Klasyczne zasady 8×8**: obowiązkowe bicie (zasada większości), bicie do tyłu zwykłym pionkiem, wielokrotne bicia, latająca damka.
- **Widok 2D / lekki 3D**: przełącznik perspektywy na żywo w pasku gry.
- **Responsywność**: dopasowane do desktopu i telefonów.
- **Zero zależności i brak backendu**: czysty HTML5, CSS3, ES Modules, Web Audio API.

---

## Jak uruchomić aplikację lokalnie

> **Ważne:** Nie otwieraj pliku `index.html` bezpośrednio z dysku (`file://...`) — przeglądarki (m.in. Firefox i Chrome) blokują wtedy ładowanie modułów JS (`type="module"`) przez politykę CORS. Uruchom aplikację przez dowolny prosty serwer HTTP:

### Opcja 1: Python 3 (najprostsza)
```bash
git clone https://github.com/lukaszbee/warcnba.git
cd warcnba
python3 -m http.server 8080
```
Następnie otwórz w przeglądarce: `http://localhost:8080`

### Opcja 2: Node.js (`npx`)
```bash
npx serve .
```
Następnie otwórz adres wyświetlony w terminalu (np. `http://localhost:3000`).

### Opcja 3: VS Code
Zainstaluj rozszerzenie **Live Server**, kliknij prawym na `index.html` -> **Open with Live Server**.

---

## Wdrożenie na Cloudflare (Workers Static Assets + GitHub auto-deploy)
1. Zaloguj się do **Cloudflare Dashboard** -> *Workers & Pages* -> *Create* -> *Import a repository*.
2. Połącz konto GitHub i wybierz repozytorium `lukaszbee/warcnba`.
3. Ustawienia buildu:
   - **Build command:** *(zostaw puste)*
   - **Deploy command:** `npx wrangler deploy` *(domyślne)*
4. Kliknij **Deploy** — konfiguracja (`wrangler.jsonc` + `.assetsignore`) jest już w repo. Każdy `git push` na `main` wdroży nową wersję automatycznie.

---

## Testy jednostkowe
Wymagany Node.js 18+:
```bash
node --test tests/engine.test.mjs
```

## Struktura projektu
- `index.html` — struktura strony (lobby wyboru drużyn, plansza, modal końca gry)
- `css/styles.css` — stylistyka parkietu, pionki 3D, przełącznik 2D/3D, responsywność
- `js/teams.js` — metadane 30 drużyn NBA
- `js/engine.js` — czysty silnik reguł warcabów 8×8
- `js/ai.js` — przeciwnik komputerowy (3 poziomy)
- `js/ui.js` — renderowanie lobby, HUD i planszy
- `js/sound.js` — syntetyczne dźwięki (Web Audio API)
- `js/app.js` — kontroler gry i obsługa zdarzeń
- `assets/logos/*.svg` — 30 lokalnych logotypów NBA
- `scripts/fetch-logos.mjs` — skrypt pobierający logotypy
- `tests/engine.test.mjs` — testy jednostkowe silnika, AI i zasobów SVG
