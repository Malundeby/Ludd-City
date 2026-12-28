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

## 0.1.1 – ytelsesoptimalisering, fortsatt trinn 1
- GitHub Pages v0.1.0 er publisert; denne oppdateringen fortsetter ytelsesarbeidet før iPad-godkjenning.
- Vinduer/dører og vei-/rullebanemerking bruker ensidige flater i stedet for bokser; fly og cockpit er slått sammen etter materiale. Fortsatt 200 hus. Mer avrundet flykropp, motorinntak, cockpitpanel, gavltak, jordbruksfelt og strandlinje.
- Ny 60 s tidsindeksert ellipserute over både by og vann, der passeringene ikke endres ved lav FPS. Manuell styring bruker fortsatt fast fysikksteg; testen sammenlignes kun mellom like versjoner, rute og grafikkinnstilling.
- Bedre dynamisk oppløsning med hysterese og lavere pikselratio på skjermer med høy DPR; begrenset rendering i pause/startskjerm, mindre UI-oppdateringer under benchmark, avbryter ved skjermendring.
- Kamerabane rundt flyet ved finger/musedrag i ute-/sidevisning. Store retningsknapper.
- Lokalt: sju enhetstester og produksjonsbygg består. Ved samme startvisning: 21 tegnekall / 10 693 trekanter med 200 hus, mot tidligere 45 / 24 527. Tallene er geometri-/tegnekallmålinger, ikke dokumentasjon på iPad-FPS.
- Neste port: fysisk iPad Air 2. Ingen videre steg eller backend-endring før den er validert.
- Full 60 s nettleserprøve på Chromium 131/SwiftShader, Lav 665 × 499: maks 22 tegnekall / 10 703 trekanter; 6 FPS, p95 600 ms (programvarerendering, målet ikke nådd og ikke en iPad-måling). Rapporten ble lastet ned; ingen JavaScript-feil. Ute-/cockpit-/sidevisning og kameradrag sjekket; mobilvisning kontrollert.

## 0.2.0 – lokal byprototype (utviklingsport, ikke enhetsgodkjent)
- Eieren har vist to videoer fra iPad: HUD viste 58–60 FPS, 15–22 tegnekall, 200 hus og opptil 1024 × 704 px. Automatisk måling ble avbrutt rundt 57/60 sek. Full rapport/p95 og langtidstest mangler. Eieren ba om videre utvikling; behold derfor flytesten uendret på flytest.html og test ny by parallelt.
- Ny hovedside med 4 × 4 km kystkart, fritt kamera med zoom/rotasjon, tomt land, hus/rekkehus/blokker/skyskrapere/veier/park/flyplass, plassering og bekreftelse, rotasjon, riving og kollisjonssjekk.
- 1 million startkapital og foreløpig økonomi: 90 s aktiv spilletid per dag, 25 000 støtte/dag, 1 000 per fornøyd innbygger, ingen inaktiv inntekt, park 25 000, vei og flyplass som tidligere forslag. Justeres etter eierens tilbakemelding.
- Lokal lagring på samme enhet og JSON eksport/import. Ikke sikker serverlagring. Byen er ikke delt mellom enheter. Ingen innlogging/Neon/roller ennå.
- Gåfigur og enkel bil for å prøve styring fra bakken; foreløpig gratis testbil, ikke reell bilhandel. Natt/overskyet er lyssetting, ikke ferdig vær.
- Bygg og økonomiregler testet med Node. Ingen fysisk iPad-test av ny by. Miljøets Chromium manglet binærfil; nettleserrøykprøve ikke fullført lokalt.
- Neste: faktisk nettlesertest av by, utvid skalerbarhet og modellbibliotek, lagrings-API med Neon og sikker autentisering (kun server), synkronisering/roller, kjøretøyintegrasjon, cockpit, kabin, båt/tog, vær/lyd. Ikke merk porter godkjent før testresultater foreligger.

## 0.2.0 – serverforberedelse
- Ordførerrettigheter, eierskap, lønn, maksimal fire medlemmer og revisjonskontroll er implementert i servermodulen; ingen klient kan bestemme saldo, eierskap eller rolle. SQL-adapter bruker radlås og transaksjon med idempotent kvittering.
- Neon er tilkoblet. Etter eksplisitt godkjenning opprettet og kontrollert fem tabeller i utviklingsgrenen ludd-city-dev. Hovedgrenen kontrollert tom etterpå. Ingen kontoer, rader, sesjoner eller tilkoblingshemmeligheter opprettet eller publisert.
- En HTTP-prototype for innlogging, snapshot og byggekommandoer finnes, med scrypt, sesjonshash, foreløpig sperring og opprinnelseskontroll. Ikke publisert eller integrasjonstestet mot DB. Krever hosting, reell driver, sikker nettverksidentifikasjon, kontoprosess og godkjenning.

## 0.3.0 – kjøretøy og stresscene (utviklingsversjon)
- Bil, båt, passasjerfly og jagerfly i samme lokale by; tog på første bygde skinnesegment. Skinnelinje 350 kr/m er foreløpig forslag. Ikke kjøretøyhandel/transportrettigheter.
- Forenklede seks flystartknapper, gass, autopilot, fast tidssteg, grensevending, kameravalg, enkel bakgrunnsflyging/kabin og toalettinteraksjon, enkel krasj og gratis reset (ikke fysisk bergingsfly). Landings- og kollisjonsmodell er uferdig, ikke simulering av faktiske flyprosedyrer.
- Natt, overskyet, visuelt regn/snø. Ingen lyd eller ferdig terrengredigering, flere båttyper, havn eller realistiske lisensierte GLB ennå.
- Batcher kjøretøymodeller per materiale, fasadeflater og avstandsbegrensning, adaptiv oppløsning. Testby med 200 boliger er isolert fra brukerens lagring.
- Separat CI-nettleserrøykprøve for produksjonsbygget. Fysisk iPad-test fortsatt ikke fullført for denne versjonen. Ikke koblet til Vercel API/Neon fra nettleser, ingen fungerende delt by ennå.

## 0.3.1 – bredere lokal test
- Nye byggevarer: innsjø, strand og havn. De er enkle overflater/geometrier, ikke ferdig terrengdeformasjon eller seilbare innsjøer. Plassering av havn krever kystlinje. Prøveprisene er ikke endelig avtalt.
- Generisk ferje og småbåt, klær/hudtone, bilkamera, enkel valgfri prosedyrelyd (ikke musikk), tog som velger retteste sammenhengende skinnelinje. Vognene er foreløpig én stiv modell.
- Kollisjon i 250 m romlig indeks ved gåing/kjøring. Fasader skjules på avstand. 60 s reproduserbar målerute i den isolerte 200-boligers testbyen med 5 s oppvarming, eksport av JSON, og avbrudd ved skjermendring/bakgrunn.
- 28 lokale Node-tester og produksjonsbygg bestått. V0.3.0-nettleserprøve bestått på GitHub med Chromium/SwiftShader etter bytte til Ubuntu 24.04; dette er funksjonstest, ikke iPad-ytelse. V0.3.1-nettleserprøven utvides.
- Sanntidsvalg: Neon-prosjektet bruker Postgres 17, og Neon Realtime-betaen krever 18/19. Ingen oppgradering eller serviceaktivering foretatt. Racing 911 bruker WebRTC, signaling og relay. Se server/REALTIME.md. Første serverklient og interpolasjon er testet, men ikke aktivert på spilleren. Backend er ikke distribuert.

## Backend hosting candidate
- Vercel API adapter and isolated operator provisioning functions are prepared in server/. The adapter fails closed without server-only environment values; no existing Vercel project or homepage changed. The database remains unconnected to the browser. Dedicated server-package check verifies dependency installation/import without real credentials. Public deployment needs Vercel access, tested lockfile, hosting limits/rate limiting, test account approval and dev integration tests.
- 29 local tests and production build pass. No owner credentials, session strings, real family identifiers or project ID in repo.

## Verified browser and tooling checkpoint
- GitHub Actions full v0.3.1 city benchmark completed in Chromium/SwiftShader: 44 FPS, p95 33.4 ms, p99 83.3 ms, 66/2640 frames >50 ms, max 23 draw calls/11 045 triangles. Auto scale 0.42–0.66, final 430×295. Meets provisional software-test criteria; NOT an iPad pass. Original city preserved and report downloaded. Evidence: benchmarks/2026-12-27-ci-city-v0.3.1.json.
- Audit showed development-tool Vite/esbuild advisories, no runtime dependency advisories. Upgraded to Vite 8.4.6, explicit safari15/ios15 target. npm audit reports zero known advisories after update, 29 unit tests/build pass. New Chromium verification and real iPad check still required.
- Server package check passed on GitHub; lockfile captured. No live hosting, DB account rows or browser API credentials configured.

## Checkpoint – 27. desember 2026
- Vite 8 production build, Pages deployment, browser smoke (including full city
  benchmark) and server import/audit all passed on GitHub.
- Disposable PostgreSQL 17 integration passed on GitHub: actual schema, login,
  transaction row locking, concurrent building purchases, stale revisions,
  idempotent replay, role permissions, salary and login lockout.
- The next integration revision explicitly checks four-player provisioning,
  closed admissions and rejection of a fifth account / duplicate nickname.
- Next steps: physical iPad benchmark (main city), separate hosted test API,
  private test account approval, client integration, authenticated presence
  transport, four-device network test. No physical/device gate certified yet.

## 0.3.2 – configured shared-city UI
- Shared mode enabled only for a build with an explicit verified API base.
  Default production Pages remains local; no actual API is hosted or linked.
- Login form, shared snapshot, separate in-memory local backup, authoritative
  build/demolish and mayor salary controls, retry of uncertain request IDs,
  six-second revision polling, local return and server session revocation.
  Local file transfer, reset, demo and benchmark disabled while shared.
- New unit tests for endpoint restrictions, snapshots, ownership, duplicate
  commands and logout. Configured browser smoke uses fully synthetic HTTP
  responses; a live Neon/Vercel browser integration remains a separate gate.
- Shared income and movement presence are not implemented yet. No new Neon
  writes or test accounts in the approved branch.

## Shared server clock checkpoint
- Authenticated heartbeat uses database time after acquiring the city row lock.
  A shared clock is maintained inside the existing JSON snapshot, with a
  minimum 4 s cadence; simultaneous players advance the same clock only once.
  Intervals over 15 s are not credited; browser pauses heartbeat when hidden.
  This is an active-session heuristic, not proof of human interaction.
- Client cannot submit time or income. A completed day uses authoritative city
  stats and increments revision once. No new Neon tables or migration needed.
- Unit test for midnight, concurrent cadence and offline gap; PostgreSQL
  integration fixture checks simultaneous midnight requests on disposable CI.

## Verified shared UI checkpoint
- GitHub Actions disposable Postgres integration passed after the clock change,
  including two concurrent heartbeats at midnight and session revocation.
- Configured loopback synthetic browser UI test passed (run 52152430707,
  job 161266226463): sign-in, local isolation, uncertain command retry with
  the same request ID, salary, remote revision via heartbeat, logout and reload.
  Native browser fetch is invoked via its global receiver.
- 34 Node tests and production build pass. Default Pages build is still local.
  The older software-rendered benchmark was variable: mean ~44 FPS, p95 49.9 ms
  in one run, so no claim of consistent 40 ms or iPad validation.
- Executor disconnected after commit d356a19; subsequent commits are in GitHub.
  Resume by reconciling local checkout with main before editing; do not overwrite
  the newer remote tree with a stale local snapshot.
- Next: cross-origin browser HTTP verification, then deployed development API and
  private test accounts (owner approval needed), authenticated live movement,
  physical iPad 60 s benchmark. No additional Neon data/schema changes made.

## Cross-origin client verification
- Split the slow software performance benchmark and shared UI smoke into
  independent CI jobs. Both synthetic same-origin and actual loopback
  cross-origin HTTP runs passed in workflow 52152823059, job 161267482673.
  Real OPTIONS preflights, bearer header, 503 after committed purchase,
  same-request retry, salary, heartbeat, logout and local persistence checked.
  Neither uses the real Neon branch or any actual account.
- Hosting gate remains: a privately configured Vercel dev API with server-only
  secrets, exact Pages origin and an approved test household. No production
  account, new database table, or hosted API was created.

## v0.3.3 – real local multiplayer transport and rendered remote players
- Work branches tested first, then fast-forwarded main. Default Pages still
  local; the two shared features require explicit build settings.
- `src/peer-mesh.js`: 4-player WebRTC mesh (six direct data channels),
  unreliable unordered pose updates capped at 5 Hz, dropped under backpressure,
  bounded payload and signal validation, presence epoch isolation. Remote
  interpolation is display-only, no effect on local input/physics or treasury.
- `server/peer-schema.sql` OPTIONAL migration: two short-lived presence/signal
  tables. **Not applied to Neon**. Authenticated same-city signaling, one epoch
  per account, expiring lease, private recipient inbox, cursor replay, rate cap,
  logout cascade. No per-frame DB movement writes. Expired SDP/ICE inaccessible
  after 90s and removed on active joins/polls; configure idle purge before a
  live deployment. SDP/ICE may contain private network addresses; never log.
- `src/peer-session.js` ties authenticated HTTP to WebRTC. In the game, peer
  visuals clone existing low-poly models, share geometry/materials, cull by
  distance and disappear on departure. Remote avatars use provisional generic
  appearance; no passenger rides, vehicle ownership or TURN fallback yet.
- Config: server must explicitly set `LUDD_PEER_SIGNALING=1` after approved
  migration; client must explicitly build with `VITE_LUDD_API_BASE` and
  `VITE_LUDD_ENABLE_PEERS=1` to activate. Default no real API or peer transport
  on Pages. No database credentials or provider key in client.
- Verified on GitHub Actions (branch commit 72c7aa2): development unit/build
  and real four local WebRTC peers pass; full HTTP+disposable PostgreSQL+
  WebRTC integration with four actual authenticated browser clients, six
  links and all peers received three poses. Real two rendered 3D browser
  windows showed remote avatar, car, airplane and departure (workflow
  52156263270, job 161278570009). This is local CI, NOT actual internet,
  physical iPad, Neon or Vercel deployment. No external ICE servers configured;
  LAN/IP-restricted or internet tests and approved STUN/TURN plan remain.
- Next gates: owner approval of peer schema and idle-purge design, deployment
  of separate private dev API + secure credentials/approved accounts,
  live LAN/internet tests, physical iPad benchmark; then final aircraft,
  water/rail mechanics and detailed models. Local executor remains offline;
  reconcile stale checkout with remote before editing. No real Neon changes
  made in this checkpoint.

## Flight rescue and runway checkpoint
- The improved flight branch passed 43 Node tests, build and actual flight
  smoke (workflow 52157758842), then fast-forwarded main.
- Aircraft spawns at the runway threshold; arcade touchdown checks runway
  position, direction and forgiving speed/pitch. With no airport, a gentle
  landing on land is possible, not on water. This is a children's game mechanic,
  not a real pilot simulation; guided automatic landing still needs work.
- Crash shows a separate damaged-nose low-poly model, keeps external view,
  and allows a free animated orange rescue aircraft. After a fixed-step
  flyover, a replacement plane is ready without changing the treasury.
  Model created lazily; no extra draw calls while normal flight.
- Browser test forced a crash, checked locked recovery controls, waited for
  recovery, checked unchanged balance and restarted all six switches.
- Pending: owner decision about the two optional peer tables in ludd-city-dev,
  idle purge/hosted test API and iPad validation. Separate flytest preserved.
  Next independent game work: lake navigation and harbor spawn, better
  train/cabin/landing controls, models. Local executor is still offline;
  remote main is canonical. No new Neon changes made.

## v0.3.4 – water, articulated trains, automatic landing and cars
- Lake-aware smallboat steering and safe spawning at lakes or sea/harbors;
  rotated footprint, hull clearance and piers, restoration if a lake
  disappears. Ferries use sea/harbors. Branch workflow 52159383053 passed.
- Separate locomotive and two low-poly coaches follow connected rails,
  including bends and direction reversals. Cached bounded rail graph,
  coaches hidden if there is no track behind them. Branch workflow
  52160134910 passed; actual browser checked moving train and camera.
- Fixed-step automatic arcade landing at nearest or explicitly selected
  airport: approach, final and rollout; pilot can cancel, airport deletion
  aborts. Browser exercised cancel and complete landing in isolated demo
  city. Workflow 52160859717 passed; main deploy 52161092563 succeeded.
- Three original generic car models (personbil, SUV, varebil), rounded
  body geometry, material batching and lazy local camera dashboard.
  Car choice saved locally; remote vehicle appearance remains generic.
  Version 0.3.4 consistently in package, UI and benchmark.
- Branch commit 7c4542f: 51 Node tests, production build, four-peer browser
  and actual car selection/dashboard/drive/persistence browser smoke
  all passed (workflow 52162041877). JS output <600 kB before compression
  for both entry points and shared library combined. No physical device
  FPS claim; keep the original separate flytest intact.
- These are development checkpoints, not acceptance gates. iPad Air 2
  measurement (full 60s, p95 <=40ms) still required. No proposed prices
  confirmed, all vehicle variants currently free. Models are original
  procedural geometry, not final Blender/GLB assets. No new live Neon
  changes. Two peer tables still pending explicit approval; external
  hosting, idle purge and real-internet multiplayer not yet verified.
- Next independent work: aircraft instrument interaction and cabin detail,
  avatar appearance selection, better roads/airport taxiing, optional
  device tilt, audio and cross-device measurement. Keep main playable;
  local executor offline, remote authoritative until safely reconciled.

## Cockpit interaction checkpoint (0.3.4 revision)
- Original lightweight generic cockpit, six working numbered start
  switches and three extra roof switches (lamp, belt indicator, instrument
  illumination). One instanced button mesh with ray picking, compact
  material batches and two small label textures. The roof extras are local
  cosmetic controls, not actual cabin aircraft systems. Accessible HTML
  controls retained. No real aircraft-specific procedures.
- Inside camera can turn and tilt from the pilot seat. The 3D button layout
  initially overlapped touch movement controls; corrected by moving the
  main panel switches inward and upward.
- 52 Node tests, build, real peer browser, rescue, autoland and actual
  front + overhead 3D button click test all passed on branch 0622ae0,
  workflow 52163322171. Separate flytest untouched. No physical iPad
  test or new server/database changes. Next: improve cabin and avatar,
  assess real-device touch layout and frame pacing.

## Avatar wardrobe and peer appearance checkpoint (0.3.4 revision)
- 1,200 original preset combinations: five shirts, four skin tones, five
  hair colors, four trousers, and three hat choices. Existing local styles
  migrate safely; wardrobe choices stored per device with a lightweight CSS
  preview (no additional WebGL context). No profile names or free-text assets.
- Batched static avatar geometry shared across up to four clients, independent
  materials and articulated legs. Remote materials disposed on leave/mode
  switch; no remote avatar changes local colors. Local and remote car
  variants now visible independently.
- Optional bounded integer `look` in ephemeral 5 Hz pose messages; old
  clients without look remain valid. Invalid mode/look combinations rejected.
  No new database fields or authorization changes; cosmetics are visual-only.
- Branch a960798: 55 Node tests and build, real four-peer WebRTC smoke
  (workflow 52164653439), actual disposable PostgreSQL integration,
  four authenticated browser clients with six links, and two rendered city
  clients testing persisted wardrobe, remote cosmetic code, remote van,
  aircraft and leave (workflow 52164653476) all succeeded.
- Production Pages retains local-only default. This is not live external
  multiplayer or physical iPad verification. Local executor offline; no
  change to live Neon, no proposed prices confirmed. Appearance is per
  device, not server-persisted and no initial forced wardrobe screen.
- Next: real cabin room interaction, improved light/seat controls, then
  roads and airport handling. Keep physical iPad gate pending.

## Passenger cabin checkpoint (0.3.4 revision)
- Bounded fixed-step walking in the aisle, seat and stand actions near rows,
  camera moves to the selected seat at child-friendly height. Genuine
  window openings look out at the existing 3D city/terrain.
- Actual separate lavatory room with sliding access door, toilet and sink;
  accessible interaction only near cabin rear, exit always possible.
  Camera moves into the room and back into aisle; local autopilot physics
  continues while sitting or visiting. No extra external assets.
- Roof cabin light and seat-belt switch now visibly affect cabin materials
  and indicator. Neither changes flight physics. Cabin uses fewer than
  twelve material batches; initially exceeded budget, palette consolidated,
  and movable meshes have precomputed bounding spheres. Original budget
  assertion preserved.
- 58 Node tests, build, four-peer browser smoke, crash + rescue, autoland,
  physical 3D cockpit clicking, and actual seat/lavatory/continued-flight
  browser smoke passed on branch 0c3a314 (workflow 52165805887).
- No claim physical iPad validation or real shared internet city. No new
  Neon changes. Remaining: road/airport usability, vehicle ride sharing
  and permission/ownership policy, more detailed models, verified audio
  and real-device measurement. Track exact build when collecting reports.

## Exact build measurement checkpoint – 28 Dec
- Both 60-second exported reports now contain schema 2, exact CI Git SHA, screen/DPR, canvas and WebGL version. Local non-CI builds are labeled local; no telemetry upload.
- Build ed761d2de41b45270d3007164d2e1dc6121fa0e0: 58 unit tests, build, shared browser smoke and two full benchmarks passed as tests (workflow 52243915171).
- Software Chromium city: 38.1 FPS, p95 50ms, 23 draw calls, 11045 triangles. Separate flight: 35.4 FPS, p95 50.1ms, 22 draw calls, 10703 triangles. Both fail the frame-pacing target; NOT physical iPad results.
- Local snapshot of main reconstructed using GitHub files; 58 local tests/build passed. System Chromium binary missing, so actual browsers tested in GitHub Actions.
- User feedback: airport placement is red without clear cause; prioritize fit-to-view, specific validation and find-free-site; connected free-form roads and access, improved look later. Add optional one-time local 100 million exploration bonus when these improvements are ready.

## User-tested building feedback – 28 Dec
- Airport price unchanged at 5,000,000. Exact-balance purchases verified, including funds increasing while a red preview is open (preview now refreshes on economy/snapshot updates). Airport selection zooms out to show its 430×100 m footprint, displays runway and terminal ghost, explains land/overlap/missing-money failures directly by the build controls, and offers a bounded nearby free-site search. Suggestions never debit money; normal confirmation required. Airport has a marked terminal driveway/road snap point, reserved runway is still protected.
- Roads retain free angles and no visible grid. Endpoints snap to nearby road ends or centerlines/T-junctions and airport access, and each successful road segment continues at the previous endpoint until Ny vei. Rail also gets endpoint snapping; road centerline markings omitted in intersections, bounded decoration work in crowded cells. True elevation/ramp terrain is not yet implemented; next planned after user feedback.
- Local fixed-step driving uses full hull clearance against buildings/lakes/coast, stops consistently at walls, can reverse, finds safe spawn, and has gentler off-road/reverse speeds. No road price changes.
- Owner explicitly requested 100 million for exploration; local settings button "Utforsk med +100 mill." grants exactly 100,000,000 once per saved local city. Does not alter normal 1M initial money, shared treasury, database, benchmark/demo city or existing objects. User must press the button on their device.
- Local reconstructed snapshot and updated build passed 64 Node tests. Final branch 2f9a95e passed actual Chromium car collision/reversing and browser build scenarios: exact funds revalidation, real airport purchase, blocked plot explanation and free-site suggestion, two connected segments, and one-time persisted bonus (workflow 52245782228). Four-authenticated-peer real HTTP/disposable PostgreSQL and rendered two-client integration also passed (52245782285). Earlier browser fixture seeded before reload was overwritten by old save; corrected with pre-start injection and stable stop probe. No live Neon changes.
- Visual polish (cozy realistic building exteriors/landscape, curved road joins, elevation ramps) remains next. Physical Air 2 full benchmark still pending. Public default remains local; real host/Neon peer migration approval still required.

## City scenery checkpoint – 28 Dec
- New original deterministic residential art: Scandinavian-inspired muted
  facade palette, trim, side windows, chimney, green plot borders and doors.
  Apartments/skyscrapers have side windows and rooftop structures. Parks
  have cross paths and benches. Airport retains its original functional
  runway/access with threshold/edge paint, glass terminal, apron and tower.
- Connected road ends/T junctions gain a rounded asphalt pad (deduplicated,
  omitted when blocked by a house/lake/coast, crowded-cell work bounded).
  No visible grid, geometry uses existing instanced batches plus one flat
  circle geometry per region; windows remain distance/altitude limited.
- 67 local tests + production build passed; art-only theoretical full-demo
  triangle count about 32k before terrain, roads and vehicles, not a measured
  rendered-frame count. The residential plot remains the conservative
  collision boundary; scenery does not change movement or airport operation.
- Real inclines/ramps are a separate engineering step, not implemented by
  rounding flat road corners. Suggested sequence: define shared elevations
  in an optional backward-compatible road profile, snap compatible endpoint
  heights, bound slope and keep existing flat saves unchanged; render slope
  and support geometry, follow the deck in fixed-step walking/driving and
  peer snapshots, enforce placement/clearance on server, and validate
  airport entrance/runway stays safe. Test uphill/downhill, T junctions,
  side approaches, intersections at different heights, reload and four peers
  before publication. Prefer performance over scene complexity.
- GitHub Actions build, all 67 Node tests, authenticated real HTTP/WebRTC peer
  browser tests, shared browser and full WebGL browser smoke passed for code
  0fba096d1d664906126402357d6ce9c1d50a433e (runs 52246995412 and
  52246995377). Software-rendered city: 42.7 FPS, p95 50 ms, 29 calls,
  24,611 triangles; separate flight: 46.7 FPS, p95 33.4 ms, 22 calls,
  10,703 triangles. City still fails p95 target; separate flight met the
  software target. Neither result establishes actual iPad performance.

## Free building for all – owner request
- Temporary sandbox/test policy: FREE_BUILDING is enabled in the shared
  city-state rules used by both browser and authoritative server. Every
  authorized player can build all catalog objects for free even with zero
  money. The UI shows an unlimited building budget (∞ kr) and free placement;
  the prior one-time exploration bonus is hidden while this policy is on.
- Existing finite saved balances, ownership, placement rules, object limits,
  wages, income and role checks are unchanged; no data migration or live
  database write needed. The server must be deployed for the shared-city
  backend to use the same new policy. Normal costs can return by disabling
  FREE_BUILDING. Local and server tests cover zero-balance construction.

## 28 Dec 2026 – photo surfaces, first graphics pass
- Based on 4bee79d. Graphics branch graphics/photo-light-v1, browser checks on
  work/benchmark-photo-v1. Six local JPEGs (259 kB total), loaded in parallel
  with independent colour fallbacks. No remote requests. Only daytime uses
  the upper-hemisphere panorama. Warm sun and sky bounce, soft painted
  foundation shade on existing garden quads. No shadow map or postprocessing.
- src/scenery.js uses r160 Lambert UV hooks for instanced metres and continuous
  road projection. Keep the shader smoke assertion when upgrading Three.
  Auto mode reuses a bounded scale for seven days. Manual quality and city
  storage are separate. No city schema, budget, server or database changes.
- Source chain checked in Malundeby/byggespillkloss verktoy/pakk.py and
  verktoy/hent.py. CC0 assets only, resized with ImageMagick. grass from
  Grass004 (plen_d), sand and grayscale asphalt grain from Ground080 (sand_d)
  https://docs.ambientcg.com/license/ . Asphalt is a gravel approximation.
  siding from white_planks_clean, tiles from grey_roof_tiles_02, sky from
  kloofendal_48d_partly_cloudy_puresky via panel_d, tak_d and himmel.
  https://polyhaven.com/license . No third-party shaders or models imported.
- Same-day baseline CI run 52325927615, SwiftShader city 29.1 FPS, p95 66.8 ms,
  29 calls / 24611 triangles. Flight 29.5 FPS. Compare several runs before
  attributing differences to code. Safari 15 build target only, physical
  iPad Air 2 and real Safari not verified.
- Graphics 7a776ee passed 70 unit tests and peer browser (52326300791),
  shared and WebGL smoke (52326300877). Daylight city 35.8 FPS, p95 50.1 ms,
  37 calls / 22947 triangles, unchanged flight 37.3 FPS. Still above 40 ms.

## 28 Dec 2026 – first drivable slopes and landscape
- work/benchmark-hills-v1 (fb91d02 then 1efa1a9). Choose Vei, tap a
  start and a free end at least 44 m away, press Opp and build. Tap to
  extend at 4 m or use Ned to return to ground. Snapped heights are
  automatic. New routes also connect to the side of a level road.
- Optional road h0/h1 (0 or 4 metres) are relative to the old ground.
  Missing fields mean flat. Six level metres at each end, max 1:8 grade.
  city-state.js handles snapping, placement, load and server commands.
  Spatial candidates include a margin at cell edges. A local synthetic
  1500-ramp import went from 1211 to 77 ms after indexing (one run).
  No DB changes. Existing public client remains local. Update server before
  enabling remote builds, old server versions discard height fields.
- city-art.js builds instanced decks and wedges. ground-motion.js samples
  the same profile for walking, driving, cockpit, remote height and pitch.
  Side entries into retaining walls are blocked. Flat rail crossings remain
  unchanged. No level crossing on a ramp, bridge, tunnel, mid-slope T or
  tight hairpin yet. The translucent preview approximates the two landings.
- landscape.js adds a varying sand strip outside LAND within boat clearance
  and low-cost ridges beyond the flyable area. The interior stays flat
  except for roads. Do not move existing lots or airfields. Next stage
  needs shared terrain sampling with flat pads for buildings and runways,
  compatible old saves, rail grades and natural joins at variable heights.
  Existing aircraft collision logic still does not model raised road decks.
- fb91d02 passed 77 tests, peer, shared and browser smoke incl. building
  a ramp and reloading. Run 52327377233 measured city 33.9 FPS, p95 50.1 ms,
  38 calls and 29327 triangles. Flight 35.1 FPS. The demo route still uses
  200 residences and flat roads. Ramp transit tested separately. 1efa1a9
  scales facade distance and altitude with resolution and adds a forward
  clearance probe. 180 headings tested locally up, across and down.
- Local JavaScriptCoreGTK ran the bundled road save/load, car traversal and
  landscape checks. This does not test WebGL in iOS Safari. Physical iPad
  measurements and visual review on device remain open. Free build stays on.
