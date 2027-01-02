# Verso lo store

Richiesta di Nicola dell'1/1/2027: più argomenti e un'app che chiunque possa usare, da mettere nello store. Lavoro intensivo fino a domenica 3/1/2027 alle 13:00. Questa è la lista di lavoro: chi finisce un punto lo segna `[x]` con la data.

## Regole

- Chi usa già l'app (la mamma di Nicola) non deve perdere niente: progressi, codice e lezioni sbloccate restano.
- Ogni argomento nuovo è scritto da un agente e riletto da un altro.
- Pagamenti, account degli store, invii, contatti pubblici e altri progetti: solo con Nicola.

## App per chiunque

- [x] Punto di partenza scelto da chi la usa. (1/1)
- [x] Argomenti aperti dopo il livello 3, in una pagina «Argomenti». (1/1)
- [x] Argomenti divisi per gruppi, con icone diverse. (1/1)
- [x] Salvataggio online chiesto prima di inviare qualsiasi cosa. (1/1)
- [x] Teoria in tutti gli argomenti. (1/1)
- [x] Rilettura di tutte le lezioni pubblicate fino all'1/1: 12 livelli e 16 argomenti. (1/1)
- [x] Pagina della privacy in italiano e in inglese. (1/1) Mancano il contatto e chi gestisce l'app.
- [x] Prova automatica nel browser del percorso principale, a ogni pull request (`tests-browser/percorso.mjs`). (1/1)
- [x] Audio che restano sul telefono dopo gli aggiornamenti, e «Scarica gli audio». (1/1)
- [x] Il tasto Indietro del telefono risale di una schermata, con conferma dentro le lezioni. (1/1)
- [x] Correzioni dalla prova di tre utenti nuovi: errori spiegati, apostrofi, ritorno dopo una pausa, codice dopo la prima lezione, teoria al maschile. (1/1)
- [x] Correzioni dal controllo di accessibilità, 17 punti. (1/1) Da provare con TalkBack su un telefono vero.
- [x] Correzioni dalla seconda prova: cambio telefono, ripasso lungo, home con i progressi, pulsanti per gruppo, ordine delle parole, «have got», «please». (1/1)
- [x] Salvataggio online che regge 5.590 frasi studiate. (1/1)
- [x] Ripasso provato su 90 giorni simulati: parole nuove e sbagliate tornano prima, due giri leggeri al giorno, data del telefono sbagliata, ritorno dopo una pausa (`scegliRipasso` in `src/srs.js`). (2/1)
- [x] Rete lenta, senza internet, memoria piena e versioni nuove con il pulsante «Aggiorna» (`tests-browser/rete.mjs`). (1/1)
- [x] Passato prossimo: accettato anche «I've called the doctor» dove l'italiano lo permette, 333 risposte su 72 frasi. (1/1)

## Argomenti

- [x] In coda: animali, orari, feste, corpo, medico, «Chiedere e dare aiuto» (al posto di «Croce Rossa»: in un'app pubblica il nome farebbe pensare a un legame). (1/1)
- [x] Ristorante, aeroporto, albergo, banca e posta, colloquio, affitto. (1/1)
- [x] Scuola, sport, cucinare, computer, natura, amicizia, auto, bambini, musica film e libri: con un disegno ciascuno. (1/1)
- [x] Livelli 13–38. (2/1)
- [x] Aspetto e carattere, colori, mezzi pubblici, soldi, trasloco, parrucchiere, giardino, notizie. (1/1)
- [x] Farmacia, dentista, riparazioni, mercato, vicini, invito a cena, dormire, progetti. (1/1)
- [x] Cura, volontariato, mare, montagna, stagioni, palestra, comprare online, valigia, bar, oggetti smarriti, raccontare, complimenti, lamentele, faccende, musica, compleanno. (1/1)
- [x] Biblioteca, appuntamento, mangiare sano, risparmiare energia. (2/1)

## Store

- [x] Requisiti di Google Play verificati sulle pagine ufficiali (`docs/store/pubblicazione.md`). Da verificare: quota di iscrizione, contatti mostrati, Apple. (1/1)
- [x] Testi della scheda. (1/1)
- [x] Immagini della scheda. (1/1) Da rifare con `node scripts/store-immagini.mjs` quando cambia la grafica.
- [x] Pacchetto Android di prova, costruito da GitHub Actions (`docs/store/android.md`). (1/1) Mai provato su un telefono.

## Blocca la pubblicazione (serve Nicola)

- [ ] Contatto pubblico, in `privacy.html` e nella scheda.
- [ ] Chi gestisce l'app (titolare del trattamento) in `privacy.html`, con base giuridica e diritti. La pagina descrive cosa fa l'app, non attesta la conformità a nessuna legge.
- [ ] Account sviluppatore Google Play. Se è personale e creato dopo il 13/11/2023: 12 tester per 14 giorni di fila.
- [ ] Repository `mounba98.github.io` o un dominio, per `assetlinks.json`.
- [ ] Pubblico di destinazione (proposta: 18+).
- [ ] Database proprio prima dell'apertura a tutti: oggi è in «Tomo», massimo 1000 persone.
