# Spillets krav og føringer

## Visjon og enheter
Original 3D-bybygger på nett. Begynn med tomt stort område og penger; bygg storby, utforsk som figur og kjør bil, tog, båt og fly. Opptil fire samtidige spillere i delt by. Store knapper og lite tekst, design for barn og familie. iPad Air 2 (iPadOS 15.8.8) er primær ytelsesport; også telefon og PC. Prioriter jevn flyt over grafikk; lengre lastetid er akseptabelt.

## Spillere
Ordfører styrer byens penger, kan rive alt og har førsterett til kjøretøy. Andre får lønn fra ordfører, kan bygge for byens penger, bare rive egne bygg og spille uten ordføreren. Passasjerer kan sitte på. Velg figurutseende og klær ved start.

## Økonomi
Start 1 000 000; småhus 100 000; leilighet/rekkehus 300 000; skyskraper 9 000 000. Forslag (ikke godkjent): vei 500/m; flyplass 5 000 000; inntekt 1000 per fornøyd innbygger per spilldag (opprinnelig idé 100 per hjerte); daglig støtte. Innbyggere liker flyplasser, hus, leiligheter og kultur. Ingen tapstilstand; vent på penger. Avklar passiv inntekt og kjøretøypriser.

## Bygging
Alle kategorier fra dag 1, kjøpes via meny; fri plassering uten synlig rutenett. Veier, hus, leiligheter, skyskrapere, biler, vann, strender, innsjøer, flyplasser, båthavn og tog. Flere flyplasser, fly mellom dem. Hus ses utenfra.

## Kjøretøy
Forslag: virkelighetsnære originale modeller uten ekte logoer. Bil og tog har enkel pilstyring. Båt: gass-spak og piler, flere båter inkl. ferje og småbåter, stort vann; avklar ønsket ferje. Fly: passasjerfly og jagerfly, gass-spak, piler, seks knapper for å ta av, ekstra trykkbare cockpitknapper inkl. tak. Passasjerfly: gå i kabin og bruk toalett mens autopiloten flyr; ved krasj blir fronten ødelagt, gratis bergingsfly kan tilkalles. Jagerfly: fri flyging raskt eller vanlig. Kamera innenfra, skrått bakfra, fra siden; forslag: dra med finger og valgfri tilt. Natt, regn, snø.

## Foreløpige ytelsesmål
Stabilt 30 FPS på iPad Air 2, 60 på nyere enheter; adaptiv oppløsning. Ca. 150 000 trekanter og 100 tegnekall per bilde, første nedlasting rundt 60 MB (mål, må måles). 4 x 4 km kart, usynlige 250 m felt, om lag 1/3 vann. Tåke, instanser og LOD for avstand. Enkle skygger, vann og vær. Detaljer primært i cockpit. Lav/middels/høy. Last ferdig by og valgt kjøretøy før kjøring. Faste fysikksteg, selvretting, nett uavhengig av lokal flyging.

## Teknisk
Three.js, Vite, Safari 15, WebGL2. Blender -> GLB med komprimerte teksturer, kun CC0/CC BY modeller og opphavsliste; Blender-filer utenfor repo. Nytt offentlig GitHub-repo og Pages. Senere lenkes det fra eksisterende familiespillside. Eksisterende tomt Neon-prosjekt for vedvarende lagring; prosjektidentifikator og tilkoblingshemmeligheter dokumenteres privat, aldri i offentlig repo. Forslag: server-API på eksisterende Vercel, ingen nøkler i klient. Sammenlign Neon Realtime og Supabase Realtime, vurder eksisterende racing-løsning. By overlever sletting av cookies, på tvers av enheter.

## Sikkerhet
Forslag: kallenavn og kort kode, hashing og sperring ved gjentatte feil. Steng for nye spillere etter at familiemedlemmer har tilgang. Slett bare egne testkontoer, aldri Neon-kontoen. Ingen fulle navn eller hemmeligheter i offentlig repo. Eierens kontoer bør sikres med 2FA. Avklar innlogging og autorisasjon før produksjon. 

## Milepæler og ubesvarte spørsmål
Se PROJECT_STATUS.md. Ingen bekreftelse av ytelsesforslag før faktisk iPad-test. Ikke begynn neste steg før gjeldende steg er validert på målenheten. Avklar priser, inntektsmodell, innlogging, passiv inntekt, telefonmodell og ferje før relevant steg.
