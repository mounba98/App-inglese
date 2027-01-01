# Guida ai contenuti

Questa guida serve a chi aggiunge contenuti all'app, in particolare alla sessione automatica di Claude che gira due volte a settimana senza nessuno davanti. Leggila tutta prima di scrivere.

## Per chi è l'app

È per una **donna italiana, principiante assoluta** di inglese. Fa l'infermiera e fa volontariato con la Croce Rossa: ha clienti e persone assistite straniere e vuole poterci **chiacchierare per ore**. Servono frasi di ogni giorno, amichevoli, utili con loro.

Il testo italiano (`it`) è scritto **al femminile**: «stanca», «contenta», «pronta», «sicura». Chi usa l'app può scegliere «Al maschile» nelle Impostazioni: per questo, **ogni volta che `it` è al femminile perché parla di chi studia**, si aggiunge anche la versione al maschile `it_m` (vedi sotto).

## Come viene usato un elemento

Prima di tutto, **una volta per lezione**, legge (o ascolta) la **teoria**. Poi, per ogni elemento:

1. **Impara**: vede `en` + `it`, sente l'audio e ripete a voce.
2. **Sceglie** tra tre risposte in inglese. Le altre due vengono da altri elementi della lezione: per questo gli elementi di una lezione devono essere **diversi tra loro**.
3. **Scrive**: vede **solo** `it` e deve digitare l'inglese. Con il pulsante «Non lo so» vede prima le iniziali e poi la soluzione.

Nella pratica libera può anche arrivare in dettatura: sente `en` e lo scrive.

Per questo `it` non deve mai contenere la risposta.

## Formato

I contenuti stanno in due file, **non** altrove:

- `content/levels.json`: un elenco di livelli, **in ordine**.
- `content/topics.json`: un elenco di argomenti.

Esiste anche `content/corso.json` (lingua, voce, titolo): **la sessione automatica non lo tocca mai** e non passa dal merge automatico.

Il JSON è indentato con **1 spazio** e termina con un a capo.

### Elemento

```json
{
  "id": "l6-04-tired-but-happy",
  "en": "I'm tired, but I'm happy",
  "it_m": "Sono stanco, ma contento",
  "it": "Sono stanca, ma contenta",
  "accept": [
    "I'm tired, but I'm happy",
    "I am tired but I am happy",
    "I'm tired but happy"
  ]
}
```

- `id`: obbligatorio, unico in **tutto** il corso.
- `en`: la frase inglese «da manuale». Obbligatorio.
- `it`: la frase italiana che lei vede. Obbligatorio.
- `it_m`: facoltativo. La stessa frase **al maschile**, mostrata al posto di `it` a chi sceglie «Al maschile» (l'app non modifica mai i contenuti: sceglie al momento di mostrare). Deve essere un testo non vuoto e **diverso da `it`**, non deve contenere la risposta (stesso controllo di `it`) e **non cambia mai il significato**: `en`, `accept` e gli id restano gli stessi. Si scrive subito **prima** di `it` (così, aggiungendolo, nessuna riga esistente cambia). Vedi la regola qui sotto.
- `accept`: facoltativo. Elenco di risposte accettate. Se manca, vale solo `en`. Se c'è, **deve contenere `en`**.
- `uguale`: facoltativo, booleano. Solo `true`, e solo quando una parola inglese è davvero identica in italiano (pizza, banana, zebra, sport, cinema, film, taxi, Anna…). Serve a far passare il controllo «la risposta non compare in `it`». Non usarlo mai per aggirare il controllo: se la risposta si legge nell'italiano, riscrivi `it`. Il test accetta `uguale` solo per parole di un elenco chiuso (pizza, pasta, banana, zebra, sport, cinema, film, taxi, anna, bar, hotel, menu, computer, internet, email, ok, password), che solo una persona può cambiare: **se ti serve `uguale` per una parola fuori elenco, non aggiungere l'elemento: scegli un'altra frase.**

### Lezione

```json
{
  "id": "l6-04",
  "title": "Collegare le frasi",
  "teoria": {
    "it": "Per unire due frasi usa «but», che vuol dire «ma». Si mette in mezzo: \"I'm tired, but I'm happy\" è «Sono stanca, ma contenta». Se il soggetto è lo stesso, puoi non ripeterlo: \"I'm tired but happy\".",
    "en": "Use \"but\" to join two ideas. It goes in the middle: \"I'm tired, but I'm happy\". If the person is the same, you can say it only once: \"I'm tired but happy\"."
  },
  "items": [ /* da 1 a 8 elementi */ ]
}
```

#### Scelta (facoltativo)

Il campo `scelta` ha un solo valore ammesso: `"ascolto"`. Si usa quando `it` rivelerebbe la risposta (per esempio «lettera A — esempio: mela»). Nella scelta multipla la studentessa allora **ascolta** la parola (parte da sola, con il pulsante «Ascolta di nuovo») e l'italiano compare solo dopo la risposta. Se l'audio non è disponibile si torna alla scelta normale, con `it` in vista.

#### Tipo (solo per l'alfabeto)

Il campo `tipo` ha un solo valore ammesso: `"ascolto"`. Serve per le lezioni **solo da ascoltare**, come l'alfabeto del livello 1: un unico schermo con tutte le righe (inglese, italiano, «Ascolta») e il pulsante «Ho finito». Niente domande, niente carte di ripasso, niente allenamento; fino a 30 elementi invece di 8. **Non usarlo per i contenuti normali**: le lezioni nuove restano da 1 a 8 elementi, con le domande (un test lo controlla).

#### Teoria

Il campo `teoria` è **obbligatorio per ogni lezione** (il test lo controlla).

- `it`: italiano semplice, niente gergo grammaticale. **Nelle lezioni nuove preferisci parole neutre** (la teoria non ha una versione al maschile): scrivi «Sono stanca» come esempio solo se serve, e tra virgolette come frase di esempio; evita di rivolgerti a chi studia con aggettivi femminili («sei pronta»: meglio «puoi iniziare»). Le teorie già scritte non si riscrivono. 3–6 frasi brevi che spiegano la regola o il trucco della lezione, con 2–3 esempi tra virgolette.
- `en`: le stesse cose in inglese molto semplice: frasi brevi, parole già insegnate quando possibile.
- Massimo 1500 caratteri ciascuna.

### Livello

```json
{
  "id": "l7",
  "title": "Il passato di essere",
  "lessons": [ /* da 3 a 5 lezioni */ ]
}
```

### Argomento

```json
{
  "id": "vestiti",
  "title": "I vestiti",
  "gruppo": "servizi",
  "lessons": [ /* da 2 a 3 lezioni */ ]
}
```

#### Gruppo (obbligatorio per gli argomenti nuovi)

La pagina «Argomenti» mostra gli argomenti divisi per gruppi, nell'ordine di questa tabella. `gruppo` ammette solo questi valori (l'elenco sta in `src/content.js`: aggiungerne uno richiede una persona).

| `gruppo` | Titolo nella pagina | Per esempio |
|---|---|---|
| `casa` | Casa e famiglia | casa, famiglia, animali, affitto |
| `cibo` | Mangiare | cibo, ristorante, cucinare |
| `salute` | Salute e aiuto | salute, corpo, medico, aiuto |
| `persone` | Persone e tempo libero | tempo libero, emozioni, feste, sport, natura, amicizia |
| `lavoro` | Lavoro e studio | lavoro, colloquio, scuola, computer |
| `viaggi` | In giro e in viaggio | città, viaggi, aeroporto, albergo |
| `servizi` | Negozi e servizi | negozi, vestiti, banca e posta |
| `ogni-giorno` | Ogni giorno | meteo, orari, telefono |

Un test controlla che **ogni** argomento abbia il suo `gruppo`. L'icona di un argomento nuovo è quella del gruppo (un disegno tutto suo, in `src/icone.js`, lo aggiunge solo una persona).

## Regole

- **Al massimo 8 elementi per lezione.**
- **3–5 lezioni per livello. 2–3 lezioni per argomento.**
- **Id**:
  - livello: `lN`, numeri consecutivi senza buchi (`l7`, poi `l8`…);
  - lezione di livello: `lN-01`, `lN-02`…;
  - elemento: `lN-01-slug`, dove `slug` descrive la frase (minuscole, numeri, trattini);
  - argomento: uno slug (`vestiti`, `tempo-libero`);
  - lezione di argomento: `slug-01`, `slug-02`;
  - elemento di argomento: `slug-01-parola`.
  - **Tutti gli id sono unici** in tutto il corso. Usa solo `a-z`, `0-9` e `-`.
- **`it` è sempre al femminile** quando parla di lei: stanca, contenta, pronta, sicura (mai «stanco», «contento»).
- **Se `it` è al femminile perché parla di chi studia, aggiungi `it_m`** (la stessa frase al maschile). Vale per chi **parla** («Sono stanca» → «Sono stanco», «Sono un'infermiera» → «Sono un infermiere», «Sono andata al parco» → «Sono andato al parco») e per chi studia quando è oggetto («Lui mi ha aiutata» → «Lui mi ha aiutato»). **Non** aggiungerlo quando il femminile riguarda un'altra persona o una cosa («Lei è la mia amica», «Una bella giornata», «Lei è arrivata»), né quando la frase si rivolge esplicitamente a un'altra donna («(a una donna)»). Se la frase è già neutra («Come stai?», «Ho fame»), non serve. Nel dubbio, preferisci scrivere frasi neutre.
- **`it` è italiano naturale**, come lo direbbe una persona: non una traduzione parola per parola. E **non contiene mai la risposta**: nessuna parola inglese di almeno 4 lettere di `en` può comparire in `it` (salvo `"uguale": true`).
- **`accept` elenca le alternative vere**: forme contratte e non (`I'm` / `I am`), sinonimi (`rubbish` / `trash`), varianti comuni (`Can I have` / `Could I have`). Non servono varianti solo di punteggiatura o maiuscole: il confronto ignora maiuscole, `, . ! ?` e apostrofi curvi. Ogni voce deve essere diversa dalle altre **dopo** questa normalizzazione (il test lo controlla).
- **Inglese americano**: scrivi `color`, `bathroom`, `apartment`, `trash`, `vacation` come risposta principale; le forme britanniche (`colour`, `rubbish`, `holiday`) possono stare solo in `accept`.
- **Niente gergo grammaticale**: non scrivere «present perfect», «verbo ausiliare», «complemento». Nei titoli e nelle frasi usa parole semplici («Che cosa ho fatto ieri»).
- **Difficoltà progressiva**: riusa le parole già insegnate nei livelli e negli argomenti precedenti, e aggiungine poche nuove per lezione. Non inserire di colpo parole e strutture che non ha mai visto.
- **Frasi di ogni giorno, amichevoli, utili con i clienti**: cose che si dicono davvero, con un tono caldo.
- **Nessun `en` ripetuto due volte nella stessa lezione.** Nessun titolo di lezione ripetuto nello stesso livello o argomento.

## Come aggiungere un livello

1. Controlla l'ultimo id in `content/levels.json`. Il nuovo è l'ultimo livello presente, +1, **in coda** (se l'ultimo è `l9`, scrivi `l10`).
2. Aggiungi in fondo all'elenco un livello con 3–5 lezioni `lN-01`, `lN-02`… e al massimo 8 elementi ciascuna.
3. Gli elementi si chiamano `lN-01-slug`.

I livelli restano **in ordine**: si sbloccano uno dopo l'altro. Non inserire mai un livello in mezzo.

## Come aggiungere un argomento

1. Scegli uno slug nuovo, non già usato (guarda `content/topics.json`).
2. Aggiungi in fondo un argomento con 2–3 lezioni `slug-01`, `slug-02`… e il suo `gruppo` (vedi «Gruppo»).
3. Gli argomenti si sbloccano **per sempre** una volta completate tutte le lezioni dei primi 3 livelli (o scegliendo di partire più avanti): aggiungerne di nuovi li rende subito disponibili.

## Cose da non fare mai

- **Non cambiare e non togliere id esistenti** (di livelli, lezioni, elementi). I progressi e le ripetizioni di chi usa l'app si basano su quegli id: cambiarli li perde. Un test (`tests/ids-baseline.json`) controlla che ogni id esistente ci sia ancora e che il suo `en` sia uguale: **si può solo aggiungere, mai togliere o cambiare**. Lo stesso test blocca anche la struttura: ogni livello o argomento esistente deve avere **esattamente** le stesse lezioni, e ogni lezione esistente **esattamente** gli stessi elementi, nello stesso ordine. Quindi **il contenuto nuovo va solo in NUOVI livelli o NUOVI argomenti**: non aggiungere lezioni a un livello o argomento esistente e non inserire elementi in una lezione esistente. Non toccare mai quel file: lo aggiorna solo una persona.
- Non riordinare elementi o lezioni esistenti.
- Non modificare codice, test, stile o altri file.

## Come controllare

```
npm test
```

(Node 22). Fa due cose: il validatore di formato (`src/content.js`) e i controlli di qualità (`tests/content-quality.test.js`): la risposta non compare in `it`, `accept` contiene `en` e non ha voci vuote o doppie, nessun `en` ripetuto in una lezione, titoli diversi, numero di lezioni, forma degli id. **Se un test fallisce, correggi il contenuto**, mai il test.

Per le correzioni fatte con una persona c'è anche `node scripts/applica-correzioni.mjs correzioni.json` (il formato è in testa al file): **la sessione automatica non lo usa**.

## Coda

Elenco delle cose da scrivere, **in ordine**. La sessione automatica scrive **una voce per volta**, **alternando**: un livello, poi un argomento, poi di nuovo un livello. Si parte dalla prima casella vuota dei Livelli. Se una delle due liste è finita, si continua con l'altra.

### Livelli

- [x] Livello: Il passato di essere (was / were) (fatto 2026-11-23)
- [x] Livello: Il passato regolare (-ed: worked, called, helped) (fatto 2026-11-30)
- [x] Livello: Il passato irregolare (went, saw, had, made…) (fatto 2026-12-07)
- [x] Livello: Il futuro con will (fatto 2026-12-14)
- [x] Livello: Il futuro con going to (fatto 2026-12-21)
- [x] Livello: Can e could (posso, riesco, potrei) (fatto 2026-12-28)
- [x] Livello: Must, have to, should (devo, dovrei) (fatto 2027-01-01)
- [x] Livello: Il presente continuo (sto facendo) (fatto 2027-01-01)
- [x] Livello: Paragonare le cose (più grande, migliore) (fatto 2027-01-01)
- [x] Livello: Frasi al telefono (fatto 2027-01-01)
- [x] Livello: Raccontare la giornata (fatto 2027-01-01)
- [x] Livello: Dare indicazioni (fatto 2027-01-01)

### Argomenti

- [x] Argomento: I vestiti (fatto 2026-11-26)
- [x] Argomento: I negozi (fatto 2026-12-03)
- [x] Argomento: La città e le indicazioni (fatto 2026-12-10)
- [x] Argomento: I viaggi (fatto 2026-12-17)
- [x] Argomento: Il telefono (fatto 2026-12-24)
- [x] Argomento: Le emozioni (fatto 2026-12-31)
- [x] Argomento: Il corpo (fatto 2027-01-01)
- [x] Argomento: Dal medico (fatto 2027-01-01)
- [x] Argomento: Chiedere e dare aiuto (fatto 2027-01-01)
- [x] Argomento: Gli animali (fatto 2027-01-01)
- [x] Argomento: Orari e appuntamenti (fatto 2027-01-01)
- [x] Argomento: Le feste (fatto 2027-01-01)
- [x] Argomento: Al ristorante (fatto 2027-01-01)
- [x] Argomento: In aeroporto (fatto 2027-01-01)
- [x] Argomento: In albergo (fatto 2027-01-01)
- [x] Argomento: In banca e in posta (fatto 2027-01-01)
- [x] Argomento: Il colloquio di lavoro (fatto 2027-01-01)
- [x] Argomento: Affittare casa (fatto 2027-01-01)
- [x] Argomento: Scuola e studio (fatto 2027-01-01)
- [x] Argomento: Lo sport (fatto 2027-01-01)
- [x] Argomento: Cucinare (fatto 2027-01-01)
- [x] Argomento: Computer e internet (fatto 2027-01-01)
- [x] Argomento: Nella natura (fatto 2027-01-01)
- [x] Argomento: Conoscersi e fare amicizia (fatto 2027-01-01)
- [x] Argomento: In macchina (fatto 2027-01-01)
- [x] Argomento: Con i bambini (fatto 2027-01-01)
- [x] Argomento: Musica, film e libri (fatto 2027-01-01)

## Procedura per la sessione automatica

0. **Se c'è già una pull request di contenuti aperta verso main, non aprirne un'altra: lavora su quel ramo, correggi finché i test passano e aggiornala.** Se dopo tre tentativi i test non passano, lascia la pull request aperta con una nota che spiega il problema, e fermati.
1. Leggi questa guida e, per lo stile e il lessico già insegnato, `content/levels.json` e `content/topics.json`.
2. **Scegli la voce**: alterna un livello e un argomento, una sola voce per esecuzione. Conta le caselle spuntate: se i Livelli ne hanno spuntate quante gli Argomenti (o meno), prendi la prima casella non spuntata dei **Livelli**; altrimenti la prima dei **Argomenti**. Se una delle due liste non ha più caselle vuote, prendi dall'altra.
3. **Se entrambe le liste sono senza caselle vuote**: aggiungi **5 nuovi livelli in fondo alla lista Livelli**, che proseguono la progressione dopo l'ultimo, e **5 nuovi argomenti in fondo alla lista Argomenti**, utili con clienti e assistiti. Usa lo stesso formato delle righe vuote (`- [ ] Livello: …`). Poi prosegui dal punto 2.
4. Scrivi la voce nel file giusto (`content/levels.json` per un livello, `content/topics.json` per un argomento), seguendo formato e regole. Usa solo parole e strutture già insegnate più poche nuove. Scrivi anche la **teoria** di ogni lezione. Prima di andare avanti rileggi tutto come una revisione: la teoria deve essere **corretta e chiara**, gli esempi giusti, il testo italiano semplice e al femminile. Controlla anche ogni `it` al femminile: se parla di chi studia, c'è l'`it_m`?
5. Spunta la casella nella Coda con la data di oggi (`date +%F`), così: `- [x] Livello: … (fatto 2026-11-21)`.
6. Lancia `npm test` e correggi i contenuti finché passa tutto. Il test controlla che le caselle spuntate corrispondano ai livelli aggiunti dopo `l6` (spuntati = livelli totali − 6) e agli argomenti aggiunti dopo i 7 iniziali (spuntati = argomenti totali − 7): non spuntare una casella senza scrivere il contenuto, e viceversa.
7. **Tocca solo** `content/*.json` e `docs/CONTENUTI.md`. Qualunque altro file, e la pull request non viene unita da sola.
8. Apri la pull request. Se tutti i test passano e hai toccato solo quei file, viene unita automaticamente.
