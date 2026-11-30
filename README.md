# Ordtavlan

Eleverna skickar ord de inte förstår från en text och sorterar dem som substantiv, verb eller övrigt. Orden visas direkt på tavlan.

| Sida | För vem |
|---|---|
| `index.html` | Projektorn: tre kolumner, QR-kod, räknare |
| `elev.html` | Eleverna (mobil eller dator) |
| `larare.html` | Bara läraren: vem som har skickat ord och vem som inte har gjort det |
| `Code.gs` | Lagringen (Apps Script i ett kalkylark) |
| `config.js` | Här klistrar du in adressen till Apps Script |

## Installation (görs en gång)

1. Skapa ett nytt Google-kalkylark. Välj **Tillägg → Apps Script**, klistra in `Code.gs` och spara.
2. Välj **Distribuera → Ny distribution → Webbapp**. Ställ in *Kör som: Jag* och *Vem har åtkomst: **Alla***. Godkänn behörigheterna.
3. Kopiera adressen som slutar på `/exec` och klistra in den i `config.js`.
4. Lägg upp alla filer utom `Code.gs` i ett publikt repo, t.ex. `ordtavlan`, och slå på GitHub Pages.

Om du ändrar i `Code.gs` senare: välj **Distribuera → Hantera distributioner → Redigera → Ny version**. Då behåller du samma adress.

## På lektionen

- Öppna `erengisle.github.io/ordtavlan/` och skriv en kod för passet, t.ex. `naa24-text3`. Samma kod en annan gång visar samma ord igen.
- Eleverna skannar QR-koden (klicka på den för att förstora) eller går till adressen och skriver koden.
- Tavlan:
  - **Klicka** på ett ord för att markera det som förklarat (det blir grått).
  - Klicka på **×** för att ta bort ett ord. Du kan ta tillbaka det i lärarrutan.
  - **Dra** ett ord till en annan kolumn för att ändra ordklass.
  - En gul ram runt ett ord betyder att eleverna har valt olika ordklasser. Håll muspekaren över ordet för att se fördelningen.
- Lärarrutan öppnar du via den lilla punkten längst ner till höger på tavlan, eller med `larare.html?s=<kod>`, på en skärm som inte syns för klassen. Klistra in klasslistan med förnamn en gång. Den sparas bara i din webbläsare.

## Kontrollera orden mot texten (valfritt)

Klistra in texten under **Texten** i lärarrutan. Ord som inte finns i texten visas då bara i lärarrutan, och du kan klicka **Visa på tavlan** om ett sådant ord ändå ska upp. Eleven får en varning direkt ("Jag hittar inte … i texten") och kan trycka en gång till om hen är säker.

- Böjda former godtas, till exempel *utvandra* när texten har *utvandrade* och *förhandling* när texten har *förhandlingarna*.
- Starka verb kan ge en varning i onödan, till exempel *ta* när texten har *tog*. Eleven trycker då en gång till.
- Har du texten på papper kan du fota den med mobilen, markera texten i bilden och kopiera den (Live Text på iPhone, Google Lens på Android). Klistra sedan in den.
- Texten gäller för den kod du har öppen. Spara en tom ruta för att stänga av kontrollen.

## Bra att veta

- I lärarrutan blir en elev gul om hen inte har skickat något på 5 minuter.

- Ett ords siffra visar hur många *olika* elever som har skickat det.
- Varje pass får en egen flik i kalkylarket (`pass_<kod>`) med tid, förnamn, ord och ordklass.
