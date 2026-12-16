# Från provkonto till betalande kund

## 1. Abonnemang och publicering

Arbetet utgår från bc50e5b och den lokala ändringen för provkonton. Provkunden kan skriva och förhandsvisa en annons. Den grå knappen Publish öppnar information om ett betalt abonnemang. Organisationsadministratören kan välja plan från dialogen. Månad kostar 11,70 USD och år kostar 108 USD som dras i sin helhet vid köp. Priserna är exklusive tillämplig skatt.

Stripe bekräftar betalningen och Talentio aktiverar tillgången för rätt organisation. Kunden kommer tillbaka till sin sparade annons och väljer själv när den går live. Vid avbruten betalning finns utkastet kvar. Billing länkar till Stripes portal för fakturor, betalningsmetod och abonnemang. När den betalda perioden upphör blir publicerade annonser otillgängliga för sökande. Arbetsytan behåller annonser och ansökningar. Befintliga organisationer utan Stripe-abonnemang behåller sin nuvarande åtkomst.

### Stripe-konfiguration

- Skapa två återkommande USD-priser, 108 USD per år och 11,70 USD per månad. Välj pris exklusive skatt, fast belopp och en debitering per period.
- Aktivera kort, konfigurera Stripe Tax och ställ in kundportalen för fakturor, betalningsmetod och uppsägning vid periodens slut. Låt kunden hantera betalning och uppsägning där. Aktivera planbyten senare när regler för mellanskillnad och nästa debitering är fastställda.
- Ange APP_URL, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_ANNUAL och STRIPE_PRICE_MONTHLY i rätt miljö. Håll sandbox och produktion åtskilda.
- Registrera /api/billing/webhook som destination för snapshot-händelser med API-version 2026-11-18.endive. Välj checkout.session.completed, invoice.paid, invoice.payment_failed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, customer.subscription.paused och customer.subscription.resumed.
- Verifiera båda planerna i sandbox. Testa fördröjd och upprepad webhook, avbruten checkout, nekad betalning, förnyelse, uppsägning, retur till rätt annons och nekad åtkomst för rekryterare utan administratörsroll samt för demokontot.

## 2. Verifierad e-post

Starta registreringen med e-postadress. Skicka en tidsbegränsad engångslänk genom Resend. Skapa användare, lösenord och organisation efter verifiering. Behåll valt abonnemang genom länken och använd återupptaget planval när kunden loggat in. Visa adressen som användes och stöd att skicka om och ändra adress. Använd samma princip för nya kollegor som bjuds in. Verifiera verklig leverans och återställning för utgångna länkar innan den nya registreringen ersätter den nuvarande.

## 3. Krediter och tilläggsköp

Ge betalande organisationer 20 krediter per månad även för förskottsbetalda årsplaner. Dra en kredit för en färdig annonstext eller kandidatbedömning. Dra månadskrediter först. Visa saldo och nästa påfyllning i Billing. Hantera samtidiga anrop och återför kredit vid fel. Registrera top-ups på bekräftad betalning med skydd mot upprepade Stripe-händelser. Behåll köpta krediter mellan perioderna och vid återaktivering. Stäm av prissidans löften mot det som är tillgängligt innan köp öppnas för kunder.

## 4. Produktdemo

GeoSales presenterar sin produkt i en inramad dashboardvy. För Talentio passar ett närmare utsnitt av kandidatlistan och kravpanelen, där ett CV-citat fortfarande är läsbart på mobil. [GeoSales på Dribbble](https://dribbble.com/shots/26730948-Analytics-Dashboard-Design-GeoSales)

Landningssidan har en 9,2 sekunder lång sekvens under ”See which applicants meet your requirements — and why”. Två fiktiva ansökningar visas för samma tjänst. Besökaren får se ett krav och dess CV-citat, följt av ”Not shown” för det andra CV:t. Sekvensen avslutas med rekryterarens beslut att lägga en kandidat på shortlist. Besökaren styr uppspelningen och kan gå vidare till den interaktiva demon. Vid reducerad rörelse visas hela jämförelsen i en stilla vy.

I provarbetsytan kan samma förberäknade exempel öppnas från den privata annonsförhandsvisningen. Där kan kunden klicka mellan kraven i egen takt utan AI-anrop och utan att byta konto.

## 5. Uppföljning

Mät andelen verifierade provarbetsytor som blir betalande inom 30 dagar. Följ registreringsstart, verifiering, första annonsförhandsvisning, visat exempel, öppnad checkout, betalt abonnemang och första publicering. Koppla stegen till arbetsytan där det går och håll CV-text och andra uppgifter ur händelserna. Börja med att jämföra hur många som öppnar kassan efter annonsförhandsvisningen med och utan tillgång till exemplet.

## Verifiering

Arbetskopian passerade pnpm check med 126 tester, pnpm build, Prisma-validering och git diff --check. Ett lokalt anrop till webhookrutten med Stripes signerade testmeddelande accepterades. Ändrad nyttolast och ogiltig signatur avvisades. Stripe-sandboxköp, databasens migrering i produktionsmiljön och den renderade betalningsresan återstår att verifiera.

Demokomponenten provades i Chrome vid 320 och 1280 pixlar med kontroll av uppspelning, avbrott, omspelning och reducerad rörelse.
