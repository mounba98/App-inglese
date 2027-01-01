# Pubblicare l'app: i passi per Nicola

## Cosa deve fare Nicola, in ordine

Dove toccare: i nomi dei menu sono in inglese, come nelle pagine di Google (in italiano possono essere diversi). La console si usa meglio da computer. Il tempo è scritto solo quando lo dice una pagina ufficiale. «**Non verificato**» = non controllato su una pagina ufficiale.

1. [ ] **Scegli il contatto.** Un'email da rendere pubblica (meglio una nuova, solo per l'app) e chi gestisce l'app. Mandali a Claude, che completa la pagina della privacy.
2. [ ] **Scegli l'indirizzo del sito.** Un repository `mounba98.github.io` oppure un dominio tuo. Serve per togliere la barra dell'indirizzo. Deciderlo ora: se cambia dopo, chi usa già l'app non ritrova i progressi sul telefono e deve passare con il codice o con la copia in file.
3. [ ] **Apri l'account Play Console.** Costa 25 dollari, una volta sola (niente carte prepagate). Servono documento e carta a tuo nome. Sapendo che sono **pubblici**: nome dello sviluppatore, nome legale, Paese ed email dello sviluppatore. In Europa può comparire anche lo stato di «commerciante» (trader).
4. [ ] **Conferma di avere un telefono Android.** Scarica l'app «Play Console» sul telefono ed entra con lo stesso account (per gli account personali è richiesto).
5. [ ] **Trova i tester.** Almeno 12 con un telefono Android; meglio 15 o 20. Chiedi a ognuno l'email del suo account Google e dagli `tester.md`.
6. [ ] **Crea l'app.** In Play Console tocca **Create app**: nome «Imparo l'inglese», lingua italiano, «App», «Free», email di contatto. Il nome del pacchetto non si potrà più cambiare: conferma `io.github.mounba98.imparoinglese`.
7. [ ] **Compila i dati sull'app.** **Monitor and improve → Policy and programs → App content**: privacy, pubblicità (no), accesso (niente login), pubblico (proposta: 18+), classificazione, sicurezza dei dati. Le risposte sono in `scheda.md`.
8. [ ] **Copia testi e immagini** da `scheda.md` e `immagini/` nella scheda dello store (Store listing). Posizione del menu **non verificata**.
9. [ ] **Prepara il file da caricare** (AAB firmato) con Claude: serve una chiave che conservi tu. Poi pubblica `assetlinks.json` (vedi `android.md`). Passaggio **non ancora provato**.
10. [ ] **Avvia la prova chiusa.** **Test and release → Testing → Closed testing → Manage track → Testers**: crea l'elenco delle email, scrivi il contatto per le segnalazioni, salva, carica il file e pubblica la versione. Quando lo stato è «Published», copia il link e mandalo ai tester. Il link può metterci alcune ore.
11. [ ] **Aspetta 14 giorni di fila** con almeno 12 iscritti. Chi esce e rientra riparte da zero. Raccogli le segnalazioni.
12. [ ] **Chiedi la pubblicazione.** Nella **Dashboard** tocca **Apply for production** e rispondi alle domande sulla prova. Risposta di solito entro 7 giorni, a volte di più.
13. [ ] **Pubblica.**

Pagine ufficiali: [account e quota](https://support.google.com/googleplay/android-developer/answer/6112435) · [cosa è pubblico](https://support.google.com/googleplay/android-developer/answer/13628312) · [creare l'app](https://support.google.com/googleplay/android-developer/answer/9859152) · [dati sull'app](https://support.google.com/googleplay/android-developer/answer/9859455) · [prova chiusa](https://support.google.com/googleplay/android-developer/answer/9845334) · [12 tester](https://support.google.com/googleplay/android-developer/answer/14151465)

---

## Da sapere

Fatti controllati il 1/1/2027 sulle pagine ufficiali. Ciò che è segnato **da verificare** non è stato controllato.

- **Prova chiusa obbligatoria.** Un account personale nuovo (creato dopo il 13/11/2023) deve fare una prova chiusa con **almeno 12 persone iscritte per 14 giorni di fila** prima di poter chiedere l'accesso alla pubblicazione. La risposta alla richiesta di solito arriva entro 7 giorni. Quindi, dall'inizio della prova, servono come minimo tre settimane circa. <https://support.google.com/googleplay/android-developer/answer/14151465>
- **Il pacchetto Android deve puntare all'API 36** (per app nuove e aggiornamenti dal 31/8/2026; il progetto in `android/` è già così). <https://support.google.com/googleplay/android-developer/answer/11926878>
- **Modulo «Sicurezza dei dati» e link alla privacy sono obbligatori**, anche per un'app che non raccoglie dati. <https://support.google.com/googleplay/android-developer/answer/10787469>
- **Misure delle immagini** (le nostre rientrano): <https://support.google.com/googleplay/android-developer/answer/9866151>
- **La barra dell'indirizzo.** L'app di Play sarebbe il sito dentro un contenitore Android («Trusted Web Activity»). Per nascondere la barra del browser serve un file `assetlinks.json` **nella radice del dominio**: `https://mounba98.github.io/.well-known/assetlinks.json`. Il sito oggi sta in `/App-inglese/`, quindi serve un repository chiamato `mounba98.github.io` oppure un dominio tuo. Senza, la barra resta visibile. <https://developer.chrome.com/docs/android/trusted-web-activity/integration-guide>

## Che cosa si può fare in parallelo

- Subito, anche tutte insieme: contatto (1), indirizzo (2), account (3), ricerca dei tester (5).
- Mentre si apre l'account: pagina della privacy e pacchetto di prova (`android.md`).
- Durante i 14 giorni di prova: correggere l'app e aggiungere argomenti (il sito si aggiorna senza rifare il pacchetto), rifinire la scheda.
- Non si può accorciare: i 14 giorni, poi la risposta di Google.

## Prima di aprire a molte persone

- Il salvataggio online accetta oggi al massimo **1000 codici** ed è ospitato nel progetto Supabase di un'altra app («Tomo»). I progetti gratuiti vanno in pausa dopo circa una settimana senza uso. Vedi `docs/SALVATAGGIO.md`.

## Apple

Si sa solo che la regola 4.2 delle linee guida chiede qualcosa di più di un sito impacchettato. Tutto il resto (costi, strumenti, tempi, se l'app passerebbe) è **da verificare**. Su iPhone oggi si può usare aggiungendo il sito alla schermata Home.
