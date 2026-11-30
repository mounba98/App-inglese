# Salvataggio dei progressi online

Serve a non perdere i progressi quando si cambia telefono. Niente account, niente email: un **codice personale** di 12 caratteri (es. `K7M2-9QXA-RT4P`).

## Come funziona
- Al primo avvio l'app genera il codice (60 bit casuali, alfabeto senza I e O) e lo mostra in grande finché l'utente non preme «L'ho scritto». Poi resta in fondo alla home («Cambi telefono?»).
- I progressi stanno sempre prima di tutto sul telefono (`localStorage`): l'app non aspetta mai la rete. Dopo ogni cambiamento, con 2 secondi di attesa (e quando l'app va in secondo piano), si manda una copia a Supabase. Se la rete manca, non succede nulla e si riprova al cambiamento successivo.
- Prima di scrivere online l'app **legge** sempre lo stato salvato e lo **unisce** a quello locale (lezioni completate in unione; per ogni carta vince la data di ripasso più recente, a parità il box più alto): non si perde mai nulla.
- «Ho già un codice»: si scrive il codice (anche minuscolo, anche senza trattini), si uniscono i progressi ritrovati a quelli del telefono e il codice diventa quello corrente.
- La funzione è accesa solo se `content/corso.json` ha la sezione `salvataggio` (`url` https e `chiave`). Senza, tutto funziona come prima (es. il corso di giapponese). `corso.json` non passa mai dai merge automatici.

## Sicurezza
- La chiave nel codice è quella *publishable* di Supabase: è pubblica per progettazione.
- La tabella `public.progressi` ha RLS attiva, nessuna policy e nessun permesso per `anon`/`authenticated`. Si passa solo da due funzioni `SECURITY DEFINER` (con `search_path = ''`): `salva_progressi(p_codice, p_dati)` e `carica_progressi(p_codice)`.
- Il codice è la sola «password»: chi lo conosce vede i progressi (lezioni fatte e carte di ripasso, nient'altro). Il formato è controllato anche dal server, e i dati non possono superare 200.000 byte.
- Il service worker non intercetta le richieste verso Supabase (gestisce solo GET della stessa origine): non vengono mai messe in cache.

## Il progetto Supabase
- Project id: `xzxfimkxyvfwrlqoxucj` — URL `https://xzxfimkxyvfwrlqoxucj.supabase.co`.
- SQL completo, per memoria: `docs/supabase-progressi.sql`.
- **Attenzione:** i progetti gratuiti di Supabase vanno in pausa dopo circa una settimana senza uso. Se succede, si riattiva dal dashboard (Restore project). Nel frattempo l'app continua a funzionare in locale; il salvataggio riprende da solo.
