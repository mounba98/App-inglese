# Scheda Google Play (italiano) — bozza

Preparata il 1/1/2027 e aggiornata lo stesso giorno, confrontata con l'app (livelli, argomenti, errori spiegati, audio senza internet, punto di partenza, tasto indietro). I testi tra le righe `<!-- inizio:… -->` e `<!-- fine -->` sono quelli da incollare in Play Console.
Nei testi non ci sono numeri esatti di livelli e argomenti (il 2/1/2027 sono 38 e 70): «oltre» resta vero quando se ne aggiungono. Se l'app cambia, ricontrollare le frasi. C'è solo la scheda in italiano; una in inglese non è stata preparata, perché l'app è tutta in italiano.

## Titolo (massimo 30 caratteri; ora 16)

<!-- inizio:titolo -->
Imparo l'inglese
<!-- fine -->

Da verificare: che il nome si possa usare (altre app con lo stesso nome, marchi).

## Descrizione breve (massimo 80 caratteri; ora 74)

<!-- inizio:breve -->
Inglese per principianti, in italiano: lezioni brevi, ascolto e scrittura.
<!-- fine -->

## Descrizione completa (massimo 4000 caratteri; ora 2052)

<!-- inizio:completa -->
Imparo l'inglese è un'app in italiano per chi parte da zero o quasi e vuole studiare un po' alla volta.

Scegli da dove cominciare
Da zero, con l'alfabeto. Oppure più avanti: «So le basi» o «Me la cavo». Puoi cambiare quando vuoi, dalle Impostazioni.

Una lezione, passo per passo
• Leggi una breve spiegazione. Dal quarto livello la puoi leggere anche in inglese.
• Ascolti la frase e la ripeti ad alta voce.
• Scegli la risposta giusta tra poche proposte.
• La scrivi tu. Se ti serve, tocchi «Un aiuto» oppure «Mostra la risposta».
La lezione sull'alfabeto è di solo ascolto.

Quando sbagli
L'app ti invita a riprovare. Al secondo errore mostra quello che hai scritto accanto alla risposta, con le parole diverse sottolineate.

Che cosa trovi
• Oltre 35 livelli, dai numeri e dai saluti fino al passato, al futuro e a «ha detto che…».
• Oltre 60 argomenti di ogni giorno, divisi in gruppi: casa, cibo, salute, viaggi, lavoro, negozi e altro. Si aprono dopo i primi tre livelli, o subito se cominci più avanti.
• Il ripasso, che ti ripropone le frasi dopo qualche tempo.
• L'allenamento libero con le frasi già studiate, e i numeri sempre nuovi.

Comoda da usare
• Pulsanti grandi e testo che puoi ingrandire.
• Tema chiaro o scuro.
• Puoi farti parlare al femminile o al maschile.
• Nessun account e nessuna pubblicità.

Anche senza internet
Dopo la prima apertura le lezioni funzionano anche senza internet. Gli audio ascoltati restano sul telefono; dalle Impostazioni puoi scaricare prima quelli del tuo livello, o tutti. Un audio mai ascoltato né scaricato senza connessione può non sentirsi.

I tuoi progressi
Restano sul telefono. Puoi accendere il salvataggio online per ritrovarli se cambi telefono: è facoltativo, usa un codice personale e non richiede nome o email. Lo puoi spegnere e cancellare la copia online. Il tuo nome resta sul telefono. Puoi anche salvare i progressi in un file.

Da sapere
Le frasi in inglese sono lette da una voce sintetica. I contenuti sono preparati e controllati in modo automatico: qualche errore è possibile.
<!-- fine -->

## Categoria e tag

- Tipo: app. Categoria: **Istruzione**.
- Tag: scegliere dall'elenco di Play Console quelli su apprendimento delle lingue e istruzione (i nomi esatti sono da verificare in console).
- Prezzo: gratis, senza acquisti nell'app. Pubblicità: no.

## Classificazione dei contenuti (questionario)

Risposte che seguono da quello che l'app fa oggi:

| Domanda | Risposta | Perché |
|---|---|---|
| Violenza, paura, sesso, linguaggio volgare, droghe, gioco d'azzardo | No | Frasi di vita quotidiana |
| Gli utenti comunicano tra loro o pubblicano contenuti | No | Non c'è nessuna funzione tra utenti; «Salva una copia» usa la condivisione del telefono per un proprio file |
| Posizione condivisa con altri | No | L'app non chiede la posizione |
| Acquisti digitali | No | Non ce ne sono |
| Accesso libero a internet | No | Solo i link dell'informativa privacy |

La classificazione finale la assegna il questionario (ci si aspetta quella per tutti: da verificare). Nelle frasi ci sono farmaci («Did you take your medicine?»), il fumo («You can't smoke here», «I don't smoke anymore») e un piccolo infortunio («I cut myself with a knife»): se il questionario chiede di tabacco, farmaci o ferite, dirlo. Le domande esatte del questionario non sono state controllate.

**Pubblico di destinazione: da decidere con Nicola.** Proposta: solo adulti (18 anni e più), perché l'app è scritta per adulti. Indicare fasce di bambini porta regole aggiuntive (da verificare).

Altre dichiarazioni della console: nessun accesso con credenziali; non è un'app di notizie, di salute, finanziaria o governativa (insegna frasi, non dà consigli medici).

## Sicurezza dei dati — bozza delle risposte

Ricontrollata il 1/1/2027 con `privacy.html`, `src/sync.js`, `src/online.js` e la guida ufficiale <https://support.google.com/googleplay/android-developer/answer/10787469>. Il modulo vero in console non è stato visto.

Che cosa fa l'app: con il salvataggio acceso invia a Supabase il codice personale, le lezioni finite, le carte di ripasso (sigla della frase, livello, data), i giorni degli ultimi ripassi, se gli argomenti sono aperti, il punto di partenza e il livello più avanti scelto. Il server aggiunge la data. Nome, impostazioni e risposte scritte non partono. Chi comincia adesso sceglie prima di qualsiasi invio (tranne se scrive un codice in «Ho già un codice»); chi usava già l'app tiene il salvataggio acceso e lo può spegnere.

| Domanda | Risposta proposta | Perché | Chi decide |
|---|---|---|---|
| L'app raccoglie dati? | Sì | Per Google «raccogliere» è inviare dati fuori dal telefono | Segue dal codice |
| Dati cifrati in transito | Sì | Sito in https; l'app accetta solo un indirizzo https per il salvataggio | Segue dal codice |
| Si può chiedere la cancellazione | Sì | Impostazioni → «Cancella la copia online». Serve il codice | **Nicola**: manca un contatto per chi ha perso il codice |
| Condivisione con terzi | No | La guida esclude i fornitori che trattano i dati per conto dello sviluppatore; Supabase (database) e GitHub (sito e audio) sono usati così | **Nicola**: confermare, lette le condizioni dei due servizi |
| Raccolta facoltativa | Sì, facoltativa | La guida conta come facoltativo sia il poter dire sì sia il poter disattivare | Segue dalla guida |
| Trattamento effimero | No | La copia resta salvata | Segue dal codice |
| Creazione di account | Nessuna | Il codice non ha nome, email né password | **Nicola** (interpretazione) |

Dati da dichiarare (scopo: solo «funzionalità dell'app»):

| Tipo in console | Che cos'è qui | Chi decide |
|---|---|---|
| Attività nell'app → Altre azioni | Lezioni finite, carte di ripasso, argomenti aperti, punto di partenza | **Nicola**: «Interazioni con l'app» è l'altra voce possibile |
| Informazioni personali → ID utente | Codice personale di 12 caratteri | **Nicola**: per Google è un identificativo di una persona identificabile; il codice non dice chi è. Proposta: dichiararlo, per prudenza |

- **Indirizzo IP**: lo ricevono GitHub e Supabase per la connessione; l'app non lo legge e non lo usa per localizzare o riconoscere nessuno. La guida dice di regolarsi sull'uso che se ne fa: proposta, non dichiararlo. **Decide Nicola.**
- Non raccolti: nome, email, telefono, posizione, contatti, foto, audio (l'app non usa il microfono), file (la copia resta all'utente), dati finanziari o sanitari, cronologia, identificativi del dispositivo, diagnostica.
- Analisi, pubblicità, marketing, personalizzazione: nessuna.
- Revisione di sicurezza indipendente: no.
- Link alla privacy: va sulla scheda e anche dentro l'app (c'è, in Informazioni). La pagina ha ancora «Contatto: in arrivo» e non dice chi gestisce l'app: **da completare prima**.

## Immagini (`docs/store/immagini/`)

Si rigenerano con `node scripts/store-immagini.mjs`, dall'app vera con dati inventati («Anna»). Database e audio sono simulati (i file audio veri si creano alla pubblicazione); le dimensioni in MB in `7-audio-senza-internet.png` sono stimate dal peso medio dei file pubblicati.

- `icona-512.png`: 512×512, PNG a 32 bit, quadrata piena (gli angoli li arrotonda lo store).
- `immagine-in-evidenza.png`: 1024×500, senza trasparenza.
- Schermate per telefono, 1080×1920 senza trasparenza (Play ne vuole da 2 a 8, lato tra 320 e 3840 px, il lungo al massimo 2,3 volte il corto: <https://support.google.com/googleplay/android-developer/answer/9866151>), in quest'ordine:
  1. `1-home.png`: la lezione di oggi e il ripasso.
  2. `2-punto-di-partenza.png`: scegliere da dove cominciare.
  3. `3-teoria.png`: la spiegazione breve.
  4. `4-scegli.png`: la scelta della risposta.
  5. `5-errore-spiegato.png`: «Hai scritto / La risposta è».
  6. `6-argomenti.png`: gli argomenti a gruppi.
  7. `7-audio-senza-internet.png`: scaricare gli audio.
  8. `8-tema-scuro.png`: scrivere, con un aiuto, nel tema scuro.
