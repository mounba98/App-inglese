# Salvataggio dei progressi online

Serve a non perdere i progressi quando si cambia telefono. Niente account, niente email: un **codice personale** di 12 caratteri (es. `K7M2-9QXA-RT4P`).

## Come funziona
- Un utente nuovo sceglie se vuole il salvataggio online (vedi «La scelta»). Solo se dice «Sì» l'app genera il codice (60 bit casuali, alfabeto senza I e O) e lo mostra in grande finché l'utente non preme «L'ho scritto». Poi resta in fondo alla home («Cambi telefono?»).
- I progressi stanno sempre prima di tutto sul telefono (`localStorage`): l'app non aspetta mai la rete. Dopo ogni cambiamento, con 2 secondi di attesa (e quando l'app va in secondo piano), si manda una copia a Supabase. Se la rete manca, non succede nulla e si riprova al cambiamento successivo.
- Prima di scrivere online l'app **legge** sempre lo stato salvato e lo **unisce** a quello locale (lezioni completate in unione; per ogni carta vince la data di ripasso più recente, a parità il box più alto; per il punto di partenza vince il più avanzato): non si perde mai nulla.
- «Ho già un codice»: si scrive il codice (anche minuscolo, anche senza trattini), si uniscono i progressi ritrovati a quelli del telefono e il codice diventa quello corrente.
- **La scelta.** Utente nuovo: dopo il punto di partenza c'è «Vuoi salvare i progressi anche online?», due risposte, nessuna già scelta. Da «Iniziamo» fino alla risposta il salvataggio è spento (`<chiave>-online` = `0`, più `<chiave>-online-domanda` = `1`, così la domanda torna anche dopo un riavvio): nessuna chiamata e nessun codice. «Ho già un codice» vale come «Sì». Chi ha già progressi o un codice non riceve la domanda e tiene la sua impostazione.
- **Acceso/Spento** in Impostazioni (chiave `<chiave_progressi>-online` nel `localStorage`; se manca vale «acceso», così chi c'era prima non cambia). Da spento non parte **nessuna** chiamata a Supabase e le schede del codice spariscono; riaccendendo si rilegge, si unisce e si salva.
- **«Cancella la copia online»**: schermata di conferma (i progressi sul telefono restano, il codice smette di funzionare, il salvataggio si spegne), poi `POST rpc/elimina_progressi {"p_codice": …}`. Solo se il server risponde 200/204 l'app spegne il salvataggio e dimentica il codice (se lo riaccendi ne nasce uno nuovo). Se fallisce non cambia niente. La cancellazione aspetta un eventuale salvataggio già partito e dopo non ne parte nessuno: la riga non si ricrea (`src/online.js`, test in `tests/online.test.js`).
- **Il codice si mostra solo dopo un salvataggio riuscito.** L'app memorizza sul telefono la data dell'ultimo salvataggio riuscito (`<chiave>-ultimo`). La scheda «Il tuo codice personale» della home compare solo dopo almeno un salvataggio riuscito. In Impostazioni: se non è mai riuscito, «Il salvataggio online non è ancora riuscito: riprovo da sola.» (niente codice); se è riuscito, il codice e «Ultimo salvataggio online: <data>». Chi aveva già confermato il codice prima di questa regola lo vede ancora, con «non ancora verificato». Se il server non risponde (per esempio il progetto Supabase gratuito è in pausa) l'app resta utilizzabile; i tentativi sono pochi: all'avvio, dopo ogni cambiamento (con 2 secondi di attesa) e, solo se l'ultimo è fallito, al ritorno in primo piano (al massimo uno ogni 5 minuti).
- **Copia in un file, senza server** («Salva una copia» / «Riprendi da una copia» in Impostazioni): un piccolo JSON con solo lezioni fatte, carte di ripasso, argomenti aperti, punto di partenza e giorni degli ultimi ripassi (`formato: "inglese-progressi"`, `versione: 1`), senza nome né codice. Riprendendolo il file è controllato in modo rigoroso (`src/copia.js`, massimo 1.000.000 di byte e 20.000 voci) e **unito** ai progressi del telefono: non si perde mai nulla.
- La funzione è accesa solo se `content/corso.json` ha la sezione `salvataggio` (`url` https e `chiave`). Senza, tutto funziona come prima (es. il corso di giapponese). `corso.json` non passa mai dai merge automatici.

## Formato compatto (solo online, solo se serve)
Il server rifiuta dati da 100.000 byte in su (misurati in `jsonb`), e con tutto studiato le carte oggi sono 2.236 (circa 116 KB di JSON). Perciò (`perOnline` / `daOnline` in `src/sync.js`):

- fino a 45.000 byte di JSON si manda il formato di sempre, identico (le versioni vecchie dell'app lo leggono). La soglia tiene conto del fatto che `jsonb` pesa fino a circa 1,8 volte il testo;
- oltre, si manda `{ "v": 2, "completed": "l1-01 l1-02", "cards": "l1-01-:aXXXX b c;casa-01-:kitchenYYYY", … }`: carte raggruppate per lezione, quattro lettere maiuscole per box e scadenza, ripetute solo quando cambiano (e allora fanno anche da separatore). Con 5.590 frasi studiate e una data diversa per carta si resta sotto il limite (test in `tests/formato.test.js`, che controlla anche tutto il contenuto del momento). Misurato con PostgreSQL 16: tutto il corso di oggi pesa 169.788 byte nel formato di sempre e circa 35.000 in quello compatto; con 5.590 frasi, nel caso peggiore, 91.656. Se il corso si avvicina a 5.500 frasi serve un formato più stretto o un limite più alto;
- sul telefono e nella copia in un file il formato non cambia;
- in lettura valgono tutti e due. I pezzi rovinati si ignorano. Se la copia non si capisce, o ha una `v` più nuova, **non ci si scrive sopra**: risulta non salvato;
- una versione vecchia dell'app rimasta in cache non sa leggere `v: 2` e scriverebbe sopra solo i propri progressi; il telefono aggiornato li riunisce al primo avvio successivo.

## Ripasso
Un giro è di 8 parole. Quando ne aspettano di più (`scegliRipasso` in `src/srs.js`): fino a **2 sbagliate** (box 1, chi aspetta da più tempo), fino a **4 nuove** (box 2, le più recenti), il resto **le più vecchie** (almeno 2). Le parole sbagliate oggi non si ripropongono subito. Si propongono **due giri al giorno**: il primo in evidenza, il secondo come invito; «Per oggi va bene così» solo dopo il secondo. In «Allenamento libero» una risposta giusta alza il livello solo se la parola era da ripassare. La home mette il ripasso davanti alla lezione («Con calma») solo dopo 10 giorni di pausa; «Bentornata» già dopo 3.

Due campi **facoltativi**, `ripasso` e `ripasso2` (`"AAAA-MM-GG"`): il giorno in cui si è finito il primo giro e quello in cui si è finito anche il secondo. In unione vince la data più recente; un valore non valido vale come assente. Le versioni vecchie dell'app conoscono solo `ripasso` e tolgono `ripasso2`: al massimo si offre un giro in più (test in `tests/ritmo.test.js`).

## Punto di partenza
Due campi **facoltativi** nello stato dei progressi, quindi anche nella copia online e nel file:

- `partenza`: id del livello da cui parte «Lezione di oggi» (`"l1"`, `"l5"`, `"l7"` o quello scelto toccando una lezione bloccata);
- `apertoFino`: id del livello più alto mai scelto, presente solo se è oltre `partenza`. Tutti i livelli fino a questo restano sbloccati: abbassare la partenza non richiude niente.

Regole:
- Uno stato senza questi campi si comporta come sempre. Un valore che non è un id di livello vale come assente (il file non viene rifiutato).
- Unione (`unisciProgressi`): per ciascuno vince il più avanzato. Conseguenza: se si abbassa la partenza senza internet e online c'è ancora quella più alta, alla riapertura torna la più alta.
- Le lezioni saltate non sono mai segnate come fatte.
- Compatibilità: le versioni vecchie dell'app ignorano i campi (il formato del file resta `versione: 1`, il server non controlla le chiavi). Una versione vecchia che riscrive la copia online li toglie; il telefono aggiornato li conserva e li riunisce.

## Sicurezza
- La chiave nel codice è quella *publishable* di Supabase: è pubblica per progettazione.
- La tabella `inglese.progressi` sta nello schema `inglese`, che l'API non espone; ha RLS attiva, nessuna policy e nessun permesso per `public`/`anon`/`authenticated`. Si passa solo da tre funzioni `public.*` `SECURITY DEFINER` (con `search_path = ''`, eseguibili solo da `anon`): `salva_progressi(p_codice, p_dati)`, `carica_progressi(p_codice)` ed `elimina_progressi(p_codice)` (vedi `docs/supabase-progressi.sql`). `salva_progressi` valida codice e dati e rifiuta i codici nuovi quando ce ne sono già 1000 («spazio esaurito»).
- Il codice è la sola «password»: chi lo conosce vede i progressi (lezioni fatte e carte di ripasso, nient'altro). Il formato è controllato anche dal server, e i dati di un codice non possono superare 100 KB (100.000 byte, controllati dal server; vedi «Formato compatto»).
- Il service worker non intercetta le richieste verso Supabase (gestisce solo GET della stessa origine): non vengono mai messe in cache.

## Il progetto Supabase
- Il servizio sta dentro il progetto Supabase di un'altra app del proprietario, **«Tomo»** (ref `cpmblyunqzezamrjtlib`, URL `https://cpmblyunqzezamrjtlib.supabase.co`, migrazione `app_inglese_progressi`), perché il piano gratuito consente solo 2 progetti attivi.
- Il vecchio progetto `xzxfimkxyvfwrlqoxucj` è in pausa e non si usa più. Se Tomo viene messo in pausa o cancellato, il salvataggio online si ferma (l'app continua a funzionare in locale).
- **Limiti:** 100 KB per codice, 1000 codici in tutto. Da alzare prima di un vero lancio pubblico.
- Chi aveva già un codice lo tiene: nel nuovo progetto non c'è ancora una riga per lui, quindi `carica_progressi` risponde `null` e l'app carica i progressi locali con lo **stesso** codice.
- SQL completo, per memoria: `docs/supabase-progressi.sql`.
- **Attenzione:** i progetti gratuiti di Supabase vanno in pausa dopo circa una settimana senza uso. Se succede, si riattiva dal dashboard (Restore project). Nel frattempo l'app continua a funzionare in locale; il salvataggio riprende da solo.
