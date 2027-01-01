# Pubblicare l'app: i passi per Nicola

Fatti controllati il 1/1/2027 sulle pagine ufficiali. Ciò che è segnato **da verificare** non è stato controllato.

## Da sapere prima

- **Prova chiusa obbligatoria.** Un account personale nuovo (creato dopo il 13/11/2023) deve fare una prova chiusa con **almeno 12 persone iscritte per 14 giorni di fila** prima di poter chiedere l'accesso alla pubblicazione. La risposta alla richiesta di solito arriva entro 7 giorni. Quindi, dall'inizio della prova, servono come minimo tre settimane circa. <https://support.google.com/googleplay/android-developer/answer/14151465>
- **Il pacchetto Android deve puntare all'API 36.** <https://support.google.com/googleplay/android-developer/answer/11926878>
- **Modulo «Sicurezza dei dati» e link alla privacy sono obbligatori**, anche per un'app che non raccoglie dati. <https://support.google.com/googleplay/android-developer/answer/10787469>
- **Misure delle immagini:** <https://support.google.com/googleplay/android-developer/answer/9866151>
- **La barra dell'indirizzo.** L'app di Play sarebbe il sito dentro un contenitore Android («Trusted Web Activity»). Per nascondere la barra del browser serve un file `assetlinks.json` **nella radice del dominio**: `https://mounba98.github.io/.well-known/assetlinks.json`. Il sito oggi sta in `/App-inglese/`, quindi serve un repository chiamato `mounba98.github.io` oppure un dominio tuo. Senza, la barra resta visibile. <https://developer.chrome.com/docs/android/trusted-web-activity/integration-guide>

## I passi, in ordine

1. **Decidi** il contatto pubblico e chi risulta responsabile dell'app (serve per la pagina della privacy e per la scheda).
2. **Decidi il dominio:** repository `mounba98.github.io` o dominio tuo. Meglio farlo prima del pacchetto, perché l'indirizzo finisce dentro l'app. Attenzione: se cambia l'indirizzo del sito (dominio nuovo), chi usa già l'app non ritrova lì i progressi del telefono; deve passare con il codice o con la copia in file.
3. **Apri l'account sviluppatore** su Play Console. Quota di iscrizione: **da verificare**. Quali tuoi dati di contatto sono mostrati al pubblico: **da verificare** prima di iscriverti.
4. **Completa e pubblica la pagina della privacy.** Indirizzo dopo la pubblicazione del sito: `https://mounba98.github.io/App-inglese/privacy.html`.
5. **Trova i tester:** almeno 12 persone con un telefono Android. Meglio qualcuna in più (15 o 20), così se una si toglie non scendi sotto 12.
6. **Crea il pacchetto Android** (Trusted Web Activity, API 36). Il pacchetto di prova è descritto in `android.md`. La chiave di caricamento va conservata con cura.
7. **Pubblica `assetlinks.json`** con il nome del pacchetto e l'impronta SHA-256 della chiave di firma di Google (dove trovarla: `android.md`).
8. **Compila la console:** testi e immagini (`docs/store/scheda.md`, `docs/store/immagini/`), Sicurezza dei dati, link alla privacy, classificazione dei contenuti, pubblico di destinazione.
9. **Avvia la prova chiusa** e controlla che i 12 restino iscritti per 14 giorni di fila.
10. **Chiedi l'accesso alla pubblicazione** e aspetta la risposta (di solito fino a 7 giorni).
11. **Pubblica.**

## Che cosa si può fare in parallelo

- Subito, anche tutte insieme: contatto (1), dominio (2), account (3), ricerca dei tester (5).
- Mentre si apre l'account: pagina della privacy (4) e pacchetto di prova (6).
- Durante i 14 giorni di prova: correggere l'app e aggiungere argomenti (il sito si aggiorna senza rifare il pacchetto), rifinire la scheda.
- Non si può accorciare: i 14 giorni, poi la risposta di Google.

## Prima di aprire a molte persone

- Il salvataggio online accetta oggi al massimo **1000 codici** ed è ospitato nel progetto Supabase di un'altra app («Tomo»). I progetti gratuiti vanno in pausa dopo circa una settimana senza uso. Vedi `docs/SALVATAGGIO.md`.

## Apple

Si sa solo che la regola 4.2 delle linee guida chiede qualcosa di più di un sito impacchettato. Tutto il resto (costi, strumenti, tempi, se l'app passerebbe) è **da verificare**. Su iPhone oggi si può usare aggiungendo il sito alla schermata Home.
