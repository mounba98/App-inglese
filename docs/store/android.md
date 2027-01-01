# Il pacchetto Android di prova

Serve a installare l'app su un telefono prima di mandare qualcosa a Play. Non pubblica niente e non crea account. Il progetto è in `android/`: una «Trusted Web Activity», cioè il sito `https://mounba98.github.io/App-inglese/` aperto a tutto schermo dal browser del telefono. L'app quindi si aggiorna da sola quando si aggiorna il sito.

**Nome del pacchetto: `io.github.mounba98.imparoinglese`, da confermare: non si può più cambiare dopo la prima pubblicazione.** Se compri un dominio tuo, decidi il nome (e l'indirizzo) prima di pubblicare.

Scelta tecnica: un piccolo progetto Gradle scritto a mano con la libreria di Google `androidbrowserhelper`, non Bubblewrap. Sono pochi file leggibili, senza codice nostro, e su GitHub si costruisce senza domande interattive. Serve Android 7.0 o più recente; punta all'API 36.

## Costruirlo dal telefono

Funziona solo dopo che questi file sono arrivati sul ramo `main`.

1. Nel browser del telefono apri `github.com/mounba98/App-inglese` ed entra con il tuo account. Se mancano dei pulsanti, chiedi dal menu del browser il «sito desktop».
2. **Actions** → **Android di prova** → **Run workflow** → **Run workflow**.
3. Aspetta il segno verde (pochi minuti).
4. Apri quell'esecuzione e in fondo, sotto **Artifacts**, scarica `android-prova-N`. È un file zip e resta disponibile 14 giorni.
5. Apri lo zip con l'app «File» e tocca `inglese-prova-N.apk`.
6. Android avvisa che l'app viene da fonte sconosciuta: tocca **Impostazioni**, consenti l'installazione **per quell'app** (File o il browser), torna indietro e installa. Dopo puoi togliere il permesso.

Nello zip c'è anche un file `.aab` **non firmato**: dimostra che il formato per Play si costruisce, ma così com'è non si carica.

**È solo per provare.** L'APK è firmato con una chiave di prova nuova a ogni esecuzione: per installare una versione successiva può servire **disinstallare la precedente**. I progressi non si perdono, perché stanno nel browser.

Google sta introducendo la verifica degli sviluppatori anche per le app installate a mano; l'estensione a tutti i Paesi è annunciata per il 2027. Se il telefono rifiuta l'APK per questo motivo, segnalalo. Come si comporterà in Italia: **da verificare**. <https://developer.android.com/developer-verification>

## Che cosa controllare

Queste prove **non sono ancora state fatte su un telefono**.

- **Apertura:** icona «Inglese», schermata di avvio, poi l'app. La barra dell'indirizzo in alto è **prevista** (vedi sotto).
- **Tasto indietro:** dalle pagine interne torna a quella di prima e solo dalla pagina iniziale chiude l'app. Dentro una lezione, un ripasso o un allenamento già cominciati chiede «Vuoi uscire…?»; con la domanda aperta, «indietro» fa continuare. È provato solo in un browser di prova (Chromium): sul telefono va controllato anche con il **gesto** di Android.
- **Senza rete:** aprila una volta con la rete, poi attiva la modalità aereo e riaprila.
- **Suono:** ascolta parole e frasi, con e senza rete.
- **Testo grande:** in Impostazioni dell'app, e anche con il testo grande di Android.
- **Tema scuro:** quello del telefono e quello scelto nell'app; guarda anche le barre in alto e in basso.
- **Tablet:** ruota lo schermo.
- **Progressi già fatti:** l'app usa i dati del browser in cui si apre, di norma il **browser predefinito** (di solito Chrome). Se hai studiato lì, ritrovi tutto. Se hai studiato in un altro browser (per esempio Samsung Internet mentre il predefinito è Chrome), **non** li ritrovi: portali con il **codice personale** (o con la copia in file).
- **Senza Chrome:** su un telefono il cui browser non sa fare le Trusted Web Activity si apre una scheda del browser.

## Perché si vede la barra dell'indirizzo

Android e il browser nascondono la barra solo se il sito dichiara che l'app è sua, con un file **nella radice del dominio**:

`https://mounba98.github.io/.well-known/assetlinks.json`

Il sito sta in `/App-inglese/`, quindi quel file non può stare in questo repository: serve un repository `mounba98.github.io` (o un dominio tuo). In quel repository aggiungi anche un file vuoto `.nojekyll`, perché GitHub Pages di norma salta le cartelle che iniziano con un punto (**da verificare** aprendo l'indirizzo dopo la pubblicazione).

Contenuto esatto, con l'impronta al posto del segnaposto:

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "io.github.mounba98.imparoinglese",
      "sha256_cert_fingerprints": ["METTI_QUI_L_IMPRONTA_SHA256"]
    }
  }
]
```

**Dove si trova l'impronta:** con Play App Signing la firma sui telefoni è quella di Google, non la tua. In Play Console, dentro l'app: **Protected with Play → Play Store protection → Manage Play app signing**, sezione **App signing key**, voce **SHA-256**. Le voci del menu possono cambiare. <https://support.google.com/googleplay/android-developer/answer/9842756> · <https://developer.android.com/training/app-links/configure-assetlinks>

Per l'APK di prova non vale la pena: la sua impronta cambia a ogni esecuzione.

## Che cosa servirà per pubblicare (non ancora fatto)

- Una **chiave di caricamento**, creata e **conservata da Nicola** (con una copia di riserva). **Mai nel repository** e mai in chat. Si crea con:
  `keytool -genkeypair -v -keystore caricamento.jks -alias caricamento -keyalg RSA -keysize 2048 -validity 10000`
- Un AAB firmato con quella chiave (un passaggio a parte, da decidere: firma sul computer di Nicola oppure segreti di GitHub).
- Un numero di versione sempre crescente: ora è il numero dell'esecuzione.
- Il file `assetlinks.json` con l'impronta della chiave di Google.
- I passi di `pubblicazione.md`.
