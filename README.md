# Ludd City – Start en egen by

Nettleserbasert, originalt 3D-bybyggerspill. Hovedsiden er en lokal byprototype. Den separate flytesten er beholdt; ingen av delene er et ferdig flerspillerspill.

## Utvikling
Node 22+, deretter `npm ci`, `npm test`, `npm run dev`. Bygg med `npm run build` og kjør `npm run preview`. Three.js r160 og Vite 8.4.6 er fastlåst. Bygget sikter mot Safari 15 og krever WebGL 2. Ingen distribuert backend eller nettinnlogging i klienten. Serverkode ligger separat i server/; ingen hemmeligheter i repoet.

## Test på iPad Air 2
1. Åpne https://malundeby.github.io/Ludd-City/flytest.html i Safari med iPadOS 15.8.8. Hold enheten i landskap og lukk tunge faner.
2. Trykk Fly. Prøv piler og gass, kamera og pause.
3. La enheten være i ro. Velg Lav og trykk Start 60 sek test. Fem sekunder oppvarming + 60 sekunder fast autonom rute (ellipse-v2 i v0.1.1). Ikke bytt app/fane eller roter enheten under testen.
4. Last ned måleresultatet. Gjenta med Automatisk, eventuelt Middels/Høy.
5. Rapporter også visuell hakking, varme, nettleserkrasj, uskarphet og respons på piler. Kjør gjerne 10–15 minutter i normal bruk.

Foreløpig port: gjennomsnitt >= 30 FPS, p95 <= 40 ms og <= 5 % bilder over 50 ms, maksimalt 100 tegnekall og 150 000 trekanter. Målet må også oppleves jevnt ved manuell styring. Testen avvises dersom siden blir lagt i bakgrunnen eller WebGL-kontekst mistes. Programmet viser rapporten lokalt og sender ingen enhetsdata.

## Styring
Piltastene / WASD eller store berøringsknapper. Gassglider. Kamera: bak, cockpit, side. Dra på verdenen i utvendig/sidekamera for å se rundt flyet. Trykk på Kamera for å nullstille vinkelen. Flyet begynner i lufta; fast tidssteg og selvretting. Ingen krasj/landing i testversjonen. Automatisk grafikk justerer faktisk renderoppløsning (0,42–1,0 CSS-piksel per CSS-piksel) med hysterese; fast Lav er 0,65, Middels 0,9 og Høy 1,25, avgrenset til enhetens pikselratio.

## Publisering
Prosjektets kanoniske repo er Malundeby/Ludd-City. Kildekoden ligger på main. Velg Settings > Pages > Source > GitHub Actions og kjør arbeidsflyten for publisering. Ikke endre eksisterende racing-repo ennå. Senere lenkes spillet fra den eksisterende startsiden når brukeren har godkjent det.

## Grafikk
200 hus, innsjø, flyplass og enkelt fly. Alle sceneobjekter er egen prosedyregenerert geometri; Three.js brukes under MIT-lisens. Ingen eksterne modeller, bilder, lyd eller logoer. Verken Blender- eller GLB-arbeid er nødvendig i ytelsesprototypen; dette planlegges for senere kjøretøy.

## Lokal byprototype
Åpne https://malundeby.github.io/Ludd-City/. Velg bygg, trykk på bakken, roter om nødvendig og bekreft. Veier krever to punkter. Dra kartet, zoom eller roter kamera med knappene. Gå rundt eller kjør med piler. Byen lagres lokalt; eksportér JSON via innstillinger før sletting av nettleserdata. Økonomi og gratis testbil er foreløpige. Ingen flerspilling eller Neon tilkoblet fra spillet. Se PROJECT_STATUS.md for porter.

## Kjøretøy og testby
Velg Bil eller Kjøretøy → båt, fly, jagerfly eller tog. Alle er gratis lokale
prøvemodeller, ikke endelige kjøp. Flyet har seks forenklede spillknapper, gass,
piler, autopilot, utvendig/innvendig/sidekamera og en enkel passasjerkabin.
Kabinmodus aktiverer autopilot; gå bakover i midtgangen til toalettet. Ved
prototypekrasj kan flyet gjenopprettes gratis. Bygg minst én skinnelinje før tog;
toget følger sammenhengende skinner og velger retteste vei i kryss. Vær og 200-boligers testby finnes i
innstillinger. Testbyen er isolert og blir aldri lagret over din egen by.

Versjon 0.3.1: Innsjø/strand/båthavn, småbåt/ferje, sammenhengende skinner,
figurens genser og hudtone og valgfri lyd i innstillinger. Havnen må berøre
kysten; innsjøen er foreløpig visuell. De nye prisene er prøvebalanse.
For iPad: åpne innstillinger → Mål 60 sek i testbyen. Ikke bytt app eller
skjermretning. Etter fullført måling: Innstillinger → Last ned måling. Dette
er separat fra den opprinnelige flytesten. Tilbake til min by gjenoppretter
den lokale byen; testbyen lagres aldri.

## 0.3.2 – configured shared-city UI (not enabled on Pages)
A dedicated development build can set `VITE_LUDD_API_BASE` to a verified
HTTPS endpoint, e.g. `https://example.invalid/api` (placeholder only).
Never put database credentials, login pepper, real city IDs or session tokens
in VITE variables. The default Pages workflow leaves the API base unset.
Players receive the city locator, nickname and code privately. In Settings,
Felles by provides sign-in, a role label, member list, salary controls for the
mayor, safe retry of uncertain commands, and return to the local city.
A shared snapshot is never persisted over the local city. Server balance and
command receipts are authoritative. Authenticated foreground heartbeats advance
one shared server clock; polling does not provide live player motion. No income
is awarded for intervals longer than 15 s (provisional economy).
