# TODO — brister att åtgärda

En lista över det som saknas eller är felaktigt i talentio, sorterat efter hur mycket det spelar roll. Inget av detta är byggt — det är en förteckning.

## Nästa steg

- [ ] **Verifiera pay-as-you-go i drift.** Nyckeln är inlagd: `OPENROUTER_API_KEY` finns i `.env` och `AI_PROVIDER=openrouter`. Kvar är att köra en riktig ansökan och bekräfta att `usage.cost` faktiskt kommer tillbaka från OpenRouter (kan inte verifieras utan en live-ansökan).

## Produktriktning (avgjord i grill-sessionen)

Målet: småföretagare ska enkelt kunna skapa jobbannonser och få besökare att skicka in ansökningar. Termerna står i `GLOSSARY.md`. Produkten heter Talentio. Gränssnittet är engelskt först (engelsktalande länder), svenska därefter, med texter samlade i en fil.

**Byggordning** (varje steg ska gå att använda på egen hand):

- [x] **1. Board och Stages.** `Candidate` är nu `Application` i koden och UI:t. Fasta Stages: New, Screening, Interview, Offer, Hired, plus Rejected. AI flyttar aldrig kort. Formuläret har cover letter (uppladdad eller inskriven), valfri telefon och DOCX utöver PDF.

  **Vad som ändrades:** Board i `app/recruiter/jobs/[jobId]` med drag-och-släpp och en tillgänglig meny per kort. `PATCH /api/recruiter/applications/[id]` flyttar mellan Stages. `Application` är Prisma-modellen (tabellen heter fortfarande `Candidate` via `@@map`). `ApplicationStage` ersätter `CandidateStatus`. Pipeline: poängen sparas men flyttar aldrig en ansökan och schemalägger inga e-postmeddelanden. `AUTO_REJECT_BELOW_THRESHOLD` och `STATUS_EMAIL_DELAY_HOURS` är borta ur inställningarna, liksom `lib/scoring.ts` och dess test. `mammoth` är tillagd för DOCX-text. Migration: `20261120000001_application_stages`.

  **Verifierat:** migrationen är körd mot den lokala Docker-databasen, och ett E2E-test gick igenom: DOCX-CV + inskriven cover letter → `NEW` → `SCREENING` → `REJECTED`, status-sidan följde varje steg, och den uppladdade DOCX-filen kunde hämtas. Testansökan är borttagen. Typsnittet är nu self-hostat i `public/fonts` (Google Fonts vid bygget gav `Failed to find font override values`).
- [x] **2. Poängsättning v2.** Poängsättning körs alltid. Requirements som pills (Must have / Nice to have) med redigerbar tolkning. Varje utfall visar ett citat med källa ur CV eller brev. Strengths, Gaps och Risk factors, där varje punkt bara står i en lista. Ansökan som inte kan poängsättas märks "Not scored" och poängsätts i efterhand. Conditions blir ja/nej-frågor i formuläret. Syntetisk testuppsättning (ca 20 fall) som körs vid varje ändring och väljer modell. `EVALUATOR_VERSION` höjs. URL-maskeringen får inte hindra pills om portfolio eller GitHub. Tröskel och egen prompt per Job tas bort, i stället tre fasta poängband. Applicant kan begära granskning utan AI (flagga, poängen döljs).

  **Vad som ändrades:** `Requirement` och `ApplicationCondition` är nya modeller. `Job.customPrompt` och `Job.threshold` är borta; `Requirement.text`, `kind` (MUST/NICE), `interpretation` och `isCondition` styr poängen. `Evaluation` har fått `findings`, `strengths`, `gaps` och `riskFactors`; `pros`/`cons` finns kvar för gamla rader. `lib/ai.ts` är omskriven: en finding per Requirement, citat verifieras mot den redigerade källan (paraphras → `UNCLEAR` + `quoteVerified: false`), tre fasta band i `lib/scoring.ts` (75–100 / 40–74 / 0–39). `lib/redact.ts` ersätter URL:er med kategori (`[GITHUB URL]`, `[PORTFOLIO URL]`, `[LINKEDIN URL]`, `[URL]`). Nya API:er: `PUT /api/job-listings/[id]/requirements`, `POST /api/recruiter/applications/[id]/score`, `POST /api/status/review`. UI: Requirements-redigerare, pills på jobbsidan, Conditions som Yes/No i formuläret, assessment-dialog med citat och källa, "Score now" på Board och i tabellen, "No AI"-flagga och "Ask for a review by a person" på status-sidan. `scripts/seed-demo.ts` är omskriven med requirements och findings. `EVALUATOR_VERSION` är `2026.11.1`. Migration: `20261121000001_requirements_scoring_v2`.

  **Verifierat:** `tsc --noEmit` är rent, `tsx --test tests/**/*.test.ts` går igenom (13 tester), och `tsx scripts/eval-synthetic.ts --provider mock` kör alla 20 fall med 100 % strukturell täckning. E2E mot Docker: jobb med requirements och en condition → ansökan utan condition-answer avvisas (400) → DOCX-CV + cover letter + condition-answer → `NEW`, tre findings med citat och källa, `ApplicationCondition`-rad, assessment-dialog på board, `POST .../score` → 200, `POST /api/status/review` → `reviewRequestedWithoutAi=1` och evaluation raderad, status-sidan visar "Review requested", board visar "No AI". Demodata är reseedad (2 jobb, 6 ansökningar, 6 requirements på demo-jobbet), och `seed-job-ux-ui-designer` har fått 5 requirements. **Inte verifierat:** flödet mot en live OpenRouter-nyckel — nyckeln finns nu i `.env` (`OPENROUTER_API_KEY`, `AI_PROVIDER=openrouter`), men den syntetiska uppsättningen är bara körd i mock-läge. Kvar: kör en riktig ansökan och bekräfta att kostnaden loggas.
- [x] **3. Meddelanden, variant A.** Skicka och logga per Application. Reply-To är Recruiterns adress. Ett Stage-byte skickar aldrig något tyst, utan erbjuder ett förifyllt utkast.

  **Vad som ändrades:** `Message`-modellen (direction OUT/IN, fromAddr, toAddr, subject, text, sentBy, unik `resendId`, `readAt`) är konversationen; `EmailLog` är kvar som revisionslogg. `GET /api/recruiter/applications/[id]/message?kind=` förhandsvisar ett utkast (REPLY/INTERVIEW/REJECTION) från mallarna, `POST` skickar och loggar via `deliverEmail`, med Reply-To = rekryterarens e-post (tills en inkommande domän är satt), och blockerar på opt-out, saknad bokningslänk (`[booking link]`) och icke-konfigurerad e-post. `POST .../messages/read` markerar inkommande som läst. UI: ansökningssidan med flikarna Summary/CV/Cover letter/Messages, en konversationstråd och en composer; `?compose=interview` öppnar det förifyllda intervallutkastet från en to-do. Flytt mellan Stages (PATCH) skickar aldrig något. Inkommande svar tas emot via `lib/inbound-mail.server.ts`. To-dos (`lib/todos.ts`) frågar efter första titt, intervall och avslag.

  **Verifierat:** `tsc --noEmit` är rent, `pnpm lint` är rent, `pnpm build` bygger alla rutter, och `pnpm test` går igenom (88 tester, bl.a. "a reply nobody has read is a to-do", "asks for an invitation when someone is in Interview with no mail sent"). **I drift:** Resend är konfigurerat (`RESEND_API_KEY`, `EMAIL_FROM` i `.env`) och inkommande svar är uppsatt (`INBOUND_DOMAIN`, `RESEND_WEBHOOK_SECRET`). Kvar att verifiera live: ett skickat meddelande och ett inkommande svar mot den riktiga domänen.
- [x] **4. Enklare Job-skapande.** Titel, plats, beskrivning. Ad assist (utkast och granskning, publicerar aldrig, räknas i samma mätare). Company profile med presentation och tidigare annonser (tonbeskrivning görs en gång). Valfri "About us" på Job-sidan. JSON-LD `JobPosting` och en kopierbar länk.

  **Vad som ändrades:** Jobb-formuläret (skapa och redigera är nu **ett gemensamt formulär** i `app/recruiter/JobListingsSection.tsx` — samma fält, samma "Write with AI", krav inline, och redigera sparar kraven via `PUT /api/job-listings/[id]/requirements`). Ad assist = `POST /api/jobs/generate-description` som ger ett utkast (publicerar aldrig) och använder tenantens `toneDescription`. Company profile på `/admin` (owner-only): `BrandingSection` (namn, accentfärg, logotyp) + "About the company" (`companyDescription`) och "Ad voice / tone" (`toneDescription`), båda via `PATCH /api/tenant`. Valfri "About us" visas på den publika jobbsidan (`/t/[slug]/jobs/[jobSlug]`). JSON-LD `JobPosting` på samma sida. Kopierbar publik länk via `CopyPublicLink`.

  **Verifierat:** `tsc --noEmit`, `pnpm lint`, `pnpm build` (alla rutter) och `pnpm test` (88 tester) är gröna. AI-text är live (`AI_PROVIDER=openrouter`, nyckel i `.env`). **Kvar:** "tidigare annonser" i företagsprofilen (ingen sådan lista finns än — företagsprofilen visar presentation + ton, inte en lista över äldre jobb).
- [ ] **5. Subdomäner och inkommande svar.** `organisation.talentio.cloud` för webben. Per-Job-adress `jobbtoken+ansökningstoken@organisation.talentio.cloud` bara för svar, inte ansökningar. Postmark för inkommande (wildcard-MX), Resend för utgående. Hosting är avgjord (Docker + Caddy, se `deploy/`). Kvar: var DNS för `talentio.cloud` ligger, så subdomäner + wildcard-MX kan pekas hit.

**Avgjort och struket:** ansökan via e-post är struken. Svar syns i en Thread per Application.

**Roller (avgjort):** Owner äger sitt företags sida. Owner kan ändra företagets namn, logotyp och accentfärg (Company settings) samt sköta team, datalagring och mejlmallar. Owner kan också agera som recruiter — rollen är en behörighet, inte ett separat läge. Recruiter är en team-medlem som kan jobba med annonser och ansökningar men inte ändra företagets profil. Admin är superadmin för plattformen: OpenRouter-nyckel, prissättning och per-tenant-caps på `/admin/platform`. "Admin" i en tenant är alltså inte längre en roll kunderna ser, utan beteckningen på plattformsägaren.

**Marknader (avgjort):** Storbritannien, Irland och Australien först. Brittisk engelska (gäller även Australien), "CV" och "cover letter". USA senare, efter juridisk genomgång (delstats- och stadslagar om automatiserade rekryteringsverktyg, "résumé"). Före lansering ska en jurist granska varje marknad: Irland ligger under EU:s AI-förordning (rekrytering är högrisk), Storbritannien har egna regler för automatiserade beslut, Australien har nya krav på öppenhet kring automatiserade beslut i Privacy Act som verkar träda i kraft i december 2026 (ska verifieras).

**Applicant och AI (avgjort):** Ansökningsformuläret säger tydligt att en AI hjälper Recruitern att läsa ansökan och att en människa fattar beslutet (`ai-disclosure` finns). En länk låter Applicant begära granskning utan AI. Recruitern ser en flagga och AI score döljs för just den Application. Hör till steg 2.

**Öppet:** hosting och DNS enligt steg 5 (Q19).

## Säkerhet

- [ ] **Ingen e-postverifiering vid registrering.** `POST /api/signup` skapar kontot direkt. Den som kan gissa en e-postadress kan registrera den, men får bara tillgång till sin egen tomma organisation. Kräver Resend-nyckel.
- [ ] **Ingen återställning av lösenord.** Det finns ingen väg tillbaka om ett lösen glöms. Bara en admin kan sätta ett nytt.
- [ ] **Rate limiting i minnet.** `lib/rate-limit.ts` håller sina fönster i en `Map`. Nollställs vid omstart och delas inte mellan instanser — två containrar bakom en load balancer har två separata räknare.
- [ ] **Ingen verifiering av e-postadress vid inloggning.** `authorize()` i `lib/auth.ts` tittar bara på lösenordet.
- [ ] **Tenant-isolering enbart i applikationskoden.** SQLite har ingen radsäkerhet. Ett enda ställe som glömmer `tenantId` i ett `where` läcker data. Det finns inget test som skulle fånga det.
- [ ] **Ingen rate limit på demo-organisationens ansökningsformulär** utöver den befintliga per-IP-gränsen — `/t/demo` kan spammas med ansökningar.

## Registrering och organisationer

- [ ] **Konto utan organisation går inte att skapa.** Vill man lägga till en person i en befintlig organisation måste en admin göra det. Det finns ingen inbjudan via e-post.
- [ ] **En person kan inte byta namn på sin egen organisation** om hen inte är admin — korrekt, men det finns ingen väg att bli admin efter att ha blivit borttagen som admin.
- [ ] **Sista admin-skyddet gäller bara tenant-specifikt.** En tenant kan inte bli utan admin via API:et, men inget hindrar att alla andra konton raderas.
- [ ] **Org-namnet får inte ändra slug.** `slug` ligger i varje publik jobb-URL och är oföränderlig efter skapande. Bytet av namn ger en adress som inte matchar namnet.

## Demo

- [ ] **Demodashboarden är en egen implementation** (`app/demo/`) av rekryterarvyn. Ändras `app/recruiter/` uppdateras inte demon — de kommer att glida isär.
- [ ] **Demo-organisationen har inga mejlmallar.** Nya organisationer får dem via signup, men `demo`-tenanten skapades av `scripts/seed-demo.ts` utan. Utan Resend-nyckel spelar det ingen roll, men det är inkonsekvent.
- [ ] **Demodatan är statisk.** 6 kandidater, inga nya. Besökare som söker på demo-jobbet syns i `/demo` — okej — men det finns inget sätt att nollställa.

## Data och drift

- [ ] **Logotyp lagras som data-URL i SQLite.** 500 KB per tenant i databasen, ingen CDN, ingen bildoptimering. Blir ett problem vid många organisationer.
- [ ] **Ingen objektlagring för uppladdade CV:n.** `app/api/uploads/` skriver till containerns volym. Ingen redundans, ingen signerad URL.
- [ ] **Ingen CI.** Inga tester körs automatiskt, inga byggkontroller.
- [ ] **Testerna täcker bara AI/scoring/redigering** (`tests/ai.test.ts`, `scoring.test.ts`, `redact.test.ts`). Inget test finns för tenant-isolering, registrering eller behörigheter.
- [ ] **`lib/queue.ts` cron-omskrivning är kompilerad men aldrig testad mot Inngest.** Inngest-profilen har inte körts.
- [ ] **`User.role` är kvar för bakåtkompatibilitet** men används inte längre som auktoritativ roll. Risk för förvirring — en rad i koden som ser betydelsefull ut men inte är det.
- [ ] **Ingen paginering på kandidatlistor.** `app/recruiter/jobs/[jobId]` laddar alla kandidater för ett jobb.
- [ ] **`getActiveTenant()` kör `auth()` och en databassökning på varje sidrendering.** Fungerar, men är onödigt arbete i varje layout.

## Grafik och tillgänglighet

- [x] **`/privacy`-kontrasten.** Rubrikerna och "Legal basis"-etiketterna var mörka på mörk botten eftersom `dark:prose-invert` aldrig aktiverades — appen sätter ingen `.dark`-klass. Nu används `prose-invert` rakt igenom; verifierat med skärmbild 2026-11-22.
- [x] **Typsnittsstorlek.** Minsta text var 10–12 px. `text-xs` är nu 14 px, `text-sm` 15 px, brödtext 16 px, alla i `rem` med enhetslösa radavstånd. 10/11 px-klasserna är ersatta med `text-xs`, och `Badge` har `min-h-6` i stället för fast höjd.
- [ ] **Ingen tillgänglighetsgranskning är gjord** — inget kontrastschema, ingen tangentbordskontroll, ingen skärmläsartestning.
- [ ] **Inga egna felsidor.** `notFound()` och felsituationer visar Next.js standardvyer.
- [ ] **Danska/svenska texter blandas med engelska.** Gränssnittet är engelskt, men användaren skriver svenska.