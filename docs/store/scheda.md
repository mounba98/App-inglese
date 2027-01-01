# Scheda Google Play (italiano) — bozza

Preparata il 1/1/2027, aggiornata lo stesso giorno (scelta del salvataggio, punto di partenza, argomenti a gruppi). I testi tra le righe `<!-- inizio:… -->` e `<!-- fine -->` sono quelli da incollare in Play Console.
Prima di pubblicare, ricontrollarli: altre modifiche in corso (argomenti nuovi, punto di partenza, argomenti aperti prima) possono renderli incompleti.

## Titolo (massimo 30 caratteri)

<!-- inizio:titolo -->
Imparo l'inglese
<!-- fine -->

Da verificare: che il nome si possa usare (altre app con lo stesso nome, marchi).

## Descrizione breve (massimo 80 caratteri)

<!-- inizio:breve -->
Inglese per principianti, a lezioni brevi: ascolti, ripeti e scrivi.
<!-- fine -->

## Descrizione completa (massimo 4000 caratteri)

<!-- inizio:completa -->
Imparo l'inglese è un'app per chi parte da zero o quasi e vuole studiare un po' alla volta, in italiano.

Scegli da dove cominciare
Dall'alfabeto, se parti da zero; più avanti, se sai già le basi o te la cavi. Puoi cambiare quando vuoi.

Come funziona una lezione
• Leggi una breve spiegazione, quando c'è.
• Ascolti la frase e la ripeti ad alta voce.
• Scegli la risposta giusta tra poche proposte.
• La scrivi tu. Se non la ricordi, tocchi «Non lo so» e ricevi un aiuto.

Che cosa trovi
• Un percorso a livelli: alfabeto e numeri, saluti, essere e avere, verbi di tutti i giorni, domande utili, passato, futuro, can e could.
• Argomenti di vita quotidiana, divisi per gruppi: casa e famiglia, mangiare, salute, tempo libero, lavoro, viaggi, negozi e servizi.
• Il ripasso, che ti ripropone le frasi dopo qualche tempo.
• L'allenamento libero con le frasi già studiate.

Pensata per essere comoda
• Pulsanti grandi e testo che puoi ingrandire.
• Tema chiaro o scuro.
• Puoi farti parlare al femminile o al maschile.
• Nessun account e nessuna pubblicità.

Senza internet
Dopo la prima apertura l'app funziona anche senza internet. Gli audio ascoltati restano sul telefono; quelli del tuo livello, o tutti, li puoi scaricare prima dalle Impostazioni. Per un audio mai ascoltato né scaricato serve la connessione.

I tuoi progressi
Restano sul telefono. Se vuoi ritrovarli quando cambi telefono puoi accendere il salvataggio online con un codice personale: è facoltativo, lo scegli tu prima che l'app invii qualcosa, si può spegnere e la copia online si può cancellare. Il tuo nome resta sul telefono. Puoi anche salvare i progressi in un file.

Da sapere
Le frasi sono lette da una voce sintetica. I contenuti sono scritti e controllati in modo automatico: qualche errore è possibile.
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

La classificazione finale la assegna il questionario (da verificare; ci si aspetta quella per tutti). Rivedere se gli argomenti nuovi (Dal medico, Chiedere e dare aiuto) toccano ferite o farmaci.

**Pubblico di destinazione: da decidere con Nicola.** Proposta: solo adulti (18 anni e più), perché l'app è scritta per adulti. Indicare fasce di bambini porta regole aggiuntive (da verificare).

Altre dichiarazioni della console: nessun accesso con credenziali; non è un'app di notizie, di salute, finanziaria o governativa (insegna frasi, non dà consigli medici).

## Sicurezza dei dati — bozza delle risposte

Punto di partenza: il codice (`src/sync.js`, `src/online.js`). Con il salvataggio acceso partono verso Supabase: codice personale, lezioni finite, carte di ripasso, argomenti aperti, punto di partenza. Il server aggiunge la data. Il nome e le preferenze non partono. Chi comincia adesso sceglie se accenderlo, prima di qualsiasi invio; chi usava già l'app tiene la sua impostazione. «?» = incerto, da ricontrollare sulla guida ufficiale (answer/10787469).

| Domanda | Risposta proposta | Perché |
|---|---|---|
| L'app raccoglie o condivide dati? | Sì, raccoglie | I progressi lasciano il dispositivo, se il salvataggio online è acceso |
| Dati cifrati in transito | Sì | Il sito è in https e l'app accetta solo un indirizzo https per il salvataggio |
| Si può chiedere la cancellazione | Sì | Impostazioni → «Cancella la copia online». Limite: serve il codice; per chi l'ha perso manca ancora un contatto |
| Condivisione con terzi | No ? | Supabase e GitHub trattano i dati per far funzionare l'app (fornitori di servizio) |
| Account | L'app non crea account ? | Il codice non ha nome, email né password |

Dati raccolti da dichiarare:

| Tipo in console | Che cos'è qui | Scopo | Obbligatorio o facoltativo | Effimero |
|---|---|---|---|---|
| Attività nell'app → altre azioni ? | Lezioni finite, carte di ripasso, argomenti aperti, punto di partenza | Funzionalità dell'app | Facoltativo | No |
| Informazioni personali → ID utente ? | Codice personale di 12 caratteri | Funzionalità dell'app | Facoltativo | No |

- **Facoltativo**: l'app si usa per intero senza salvataggio online; chi comincia adesso lo sceglie prima del primo invio (nessuna risposta già scelta) e lo può spegnere da Impostazioni. Da ricontrollare sulla guida ufficiale la definizione di «facoltativo», anche per chi usava già l'app e lo ha acceso senza la domanda.
- **Indirizzo IP ?**: lo ricevono GitHub e Supabase per la connessione. L'app non lo legge e non lo usa per localizzare o riconoscere nessuno. Proposta: non dichiarare un tipo di dato apposta; da verificare.
- Non raccolti: nome (resta sul telefono), email, telefono, posizione, contatti, foto, audio e registrazioni (l'app non usa il microfono), file (la copia resta all'utente), informazioni finanziarie, dati sanitari, cronologia, identificativi del dispositivo, diagnostica e arresti (nessuno strumento nell'app).
- Finalità di analisi, pubblicità, marketing, personalizzazione: nessuna.
- Revisione di sicurezza indipendente: no.

## Immagini (`docs/store/immagini/`)

Si rigenerano con `node scripts/store-immagini.mjs`. L'audio nelle schermate è simulato (i file veri si creano alla pubblicazione).

- `icona-512.png`: 512×512, PNG a 32 bit, quadrata piena (gli angoli li arrotonda lo store; `icons/icon-512.png` li ha già arrotondati).
- `immagine-in-evidenza.png`: 1024×500, senza trasparenza.
- `1-home.png` … `6-home-scura.png`: 1080×1920.
