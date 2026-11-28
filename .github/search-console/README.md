# Digitalbok Search Console

## Första manuella testet

1. Efter godkänd sammanslagning till standardbranchen `main`, öppna **Actions → Digitalbok Search Console → Run workflow**.
2. Välj `main` och exempelvis `28d`. Markera **Spara syntetiska testfiler i ett dygn** för det första testet.
3. Starta körningen och kontrollera att **connection** och **synthetic-report** slutförs. Under **Artifacts** kan du hämta `search-console-synthetic`, som innehåller JSON och sex CSV-filer med exempeldata.
4. Lämna kryssrutan avmarkerad vid senare anslutningstester.

Anslutningstestet begär en sammanlagd rad för en avslutad dag och kasserar svaret. Ett lyckat men tomt API-svar räcker för att verifiera åtkomst. Utdatat innehåller inga sökvärden eller svarskroppar. Exempelrapporten körs i ett separat jobb utan Google-token. GitHub tillåter inloggade användare med läsåtkomst att [ladda ned artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts). Det här repositoryt är publikt, så bara syntetiska uppgifter laddas upp.

Googles officiella autentiseringsåtgärd använder den befintliga WIF-providern i `digitalbok-marketing` och tjänstekontot `digitalbok-seo@digitalbok-marketing.iam.gserviceaccount.com`. Den begär ett access-token på fem minuter med `webmasters.readonly`. Arbetsflödet är begränsat till manuella körningar från `main` i `magasinet/revisoronline`. Om autentiseringen fallerar, kontrollera WIF-villkoren, tjänstekontots befintliga IAM-bindning och dess läsbehörighet till domänegendomen.

## Rapporter och intervall

Rapporten omfattar sökord, sidor, sökord per sida, länder, enheter och daglig utveckling. Varje tabell har klick, exponeringar, CTR som andel och genomsnittlig position från API:t. Skriptet paginerar med upp till 25 000 rader per anrop och försöker på nytt vid övergående nät-, server- och kvotfel.

Intervall väljs i Kalifornientid, med slutdatum tre dagar tillbaka för att ge Googles slutliga data tid att bli tillgängliga. `16m` begränsas till äldsta datum i Googles 16-månadersfönster. Dagar som API:t utelämnar fylls inte med nollor. Google garanterar [topprader inom sina interna gränser](https://developers.google.com/webmaster-tools/v1/searchanalytics/query), så summeringar över sökord eller kombinationer kan skilja sig från totalsiffror.

## Förberedd privat överlämning till Codex

Kör den lokala exporten först när en godkänd lokal identitet med läsåtkomst finns. Använd ett kortlivat OAuth-token med `webmasters.readonly` från er godkända autentiseringsmetod. Läs in det till ett enda lokalt kommando, exempelvis i Bash

```bash
read -rs SEARCH_CONSOLE_ACCESS_TOKEN
SEARCH_CONSOLE_ACCESS_TOKEN="$SEARCH_CONSOLE_ACCESS_TOKEN" \
  python3 .github/search-console/report.py export --period 90d \
  --output /absolut/privat/katalog/ny-search-console-rapport
unset SEARCH_CONSOLE_ACCESS_TOKEN
```

Föräldrakatalogen ska redan finnas, ligga utanför Git och vara åtkomstbegränsad. Skriptet skapar den nya rapportmappen med ägaråtkomst och vägrar att exportera verklig data i GitHub Actions. Granska filerna lokalt. Dela därefter endast de rapportfiler som godkänts för en privat Codex-session med avsedda mottagare och organisationens gällande datainställningar. Dela inga tokens och använd ingen publik länk. Den befintliga WIF-providern är avsedd för GitHub Actions på `main`. En lokal OAuth-identitet eller någon automatiserad överlämning har inte konfigurerats av detta arbetsflöde.
