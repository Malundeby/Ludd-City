# Prosjektstatus – 27. desember 2026
## 0.1.0 – trinn 1
- Vite/Three.js, WebGL2, Safari 15 byggmål.
- 4 x 4 km testområde med en innsjø, 200 instansierte hus, veier og flyplass.
- Flymodell fra enkel originalgeometri, tre kamera, touch- og PC-kontroller.
- Fast 1/60 s simulasjon, automatisk selvretting og justering av oppløsning.
- Reproduserbar 60 s autonom målerute med 5 s oppvarming, FPS, p95/p99, tegnekall, trekanter og oppløsning. Lokalt JSON-resultat.
- Enhetstester for flysimulasjon og målefunksjonen. Bygg består.
- Ikke testet på iPad Air 2. Ikke godkjent steg 1. Ingen videre utvikling av trinn 2 før testen er utført og godkjent.
- Ingen server, database, innlogging, flerspilling, kjøretøykjøp eller ekte krasjlogikk. Ingen eksterne assets.

## Videre steg
1. Kjør iPad-test; juster scene, draw calls, oppløsning, sikt og stabilitet. Ikke gå videre uten målinger.
2. Figur, kart, kamera, bygging av vei og hus. Lag tydelig touch-UX, lagringsmodell og byggeoperasjoner.
3. Økonomi, innbyggere og autentisering. Valider Neon-indekser, API-validering og serverstyrt økonomi; hemmeligheter kun servermiljø.
4. Flerspilling (opptil 4). Evaluer sanntidsleverandører og eksisterende racing-implementasjon. Serverstyrte rettigheter og atomisk økonomi. Nettverksforsinkelse må ikke påvirke lokal styring.
5. Bil, flyplass og passasjerfly. Realistiske originale eller lisensierte GLB-modeller, cockpit, autopilot, kabin/do, gjenoppretting.
6. Båter, havn, tog, jagerfly.
7. Natt, regn, snø, lyd, flere modeller.

Test på iPad ved hver port; ved avbrudd fortsett fra siste godkjente port. Alle priser og autentiseringsvalg merket forslag i PRD skal avklares før implementering. Avklar også passiv inntekt, kjøretøypriser, telefonmodell og ønsket ferje. Testkontoer må skilles fra familiekontoer. Ingen private navn, IDer eller nøkler skal publiseres.

## Arbeidsprosess ved ny økt
Les README og denne loggen; hent siste commit eller ZIP. Kjør npm ci, npm test, npm run build. Jobb kun på neste uferdige oppgave, dokumenter verifiserte resultater og lagre et nytt checkpoint. Ingen påstand om enhetstest uten faktisk enhetstest. Ikke publiser private detaljer.

## Lokal røykprøve
Headless Chromium med SwiftShader (programvarerendering): scene startet, kamerabytte fungerte, benchmark startet og kunne avbrytes; ingen pageerror meldt. Første målepunkt viste 200 hus, 45 tegnekall, 24 527 trekanter. Den kunstige programvarerenderingens FPS er ikke en iPad-måling. GitHub-integrasjonen gjenkjente eierkontoen, men kan ikke opprette repo; nettleseren krevde separat innlogging. Ingen endring på GitHub/Neon/Vercel er gjort.

## Full lokal måleprøve
Den selvstendige produksjons-HTML-filen startet i headless Chromium 131 med SwiftShader, lav kvalitet (563 × 422). Tastaturstyring hevet flyet. En hel 60 s benchmark ble fullført og JSON-rapporten ble lastet ned uten JavaScript-feil. Maks 48 tegnekall / 24 563 trekanter. Programvarerendering nådde ikke ytelsesporten (7,5 FPS, p95 500 ms); ikke representativt for en fysisk iPad med GPU. Trinn 1 står fortsatt åpent.

## Repository – 27. desember 2026
Kanonisk repo valgt av eier: Malundeby/Ludd-City. Tidligere lokal kode, byggeplan og måledata flyttes hit. GitHub Pages må aktiveres og faktisk nettadresse verifiseres før iPad-testen. Ingen Neon- eller Vercel-endringer i dette steget.
