import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const flusso = leggi('.github/workflows/android-prova.yml');
const senzaCommenti = flusso.replace(/^\s*#.*$/gm, '');
const gradle = leggi('android/app/build.gradle');
const manifesto = leggi('android/app/src/main/AndroidManifest.xml').replace(/<!--[\s\S]*?-->/g, '');
const stringhe = leggi('android/app/src/main/res/values/strings.xml');
const colori = leggi('android/app/src/main/res/values/colors.xml');
const web = JSON.parse(leggi('manifest.webmanifest'));
const documento = leggi('docs/store/android.md');
const ID = 'io.github.mounba98.imparoinglese';

test('android-prova.yml: si avvia solo a mano, senza segreti e in sola lettura', () => {
  const on = senzaCommenti.match(/^on:\n((?:[ \t]+.*\n|\n)+)/m)[1];
  assert.equal(on.trim(), 'workflow_dispatch:');
  assert.ok(!/secrets\./.test(flusso));
  assert.match(senzaCommenti, /^permissions:\n  contents: read\n\n/m);
  assert.ok(!/: write/.test(senzaCommenti));
  assert.match(flusso, /retention-days: 14/);
});

test('android-prova.yml: ogni azione è fissata a un commit', () => {
  const usi = [...senzaCommenti.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
  assert.ok(usi.length >= 4);
  for (const u of usi) assert.match(u, /@[0-9a-f]{40}$/, u);
});

test('Android: nome del pacchetto uguale in tutti i file', () => {
  assert.ok(gradle.includes(`applicationId '${ID}'`));
  assert.ok(gradle.includes(`namespace '${ID}'`));
  assert.ok(stringhe.includes(`>${ID}.fileprovider<`));
  assert.ok(flusso.includes(`package: name='${ID}'`));
  assert.ok(documento.includes(`"package_name": "${ID}"`));
  assert.match(documento, /non si può più cambiare/);
});

test('Android: API 36 in compilazione, destinazione e controllo', () => {
  assert.match(gradle, /compileSdk 36\b/);
  assert.match(gradle, /targetSdk 36\b/);
  assert.match(flusso, /targetSdkVersion:'36'/);
});

test('Android: nessun permesso dichiarato, nessuna firma né WebView', () => {
  assert.ok(!/<uses-permission/.test(manifesto));
  assert.ok(!/screenOrientation|SCREEN_ORIENTATION"/.test(manifesto));
  assert.ok(!/signingConfig|storePassword/.test(gradle));
  assert.match(manifesto, /FALLBACK_STRATEGY"\s+android:value="customtabs"/);
});

test('Android: nomi, colori e indirizzo come nel sito', () => {
  assert.ok(stringhe.includes(`name="app_name">${web.name.replace("'", "\\'")}<`));
  assert.ok(stringhe.includes(`name="launcher_name">${web.short_name}<`));
  const colore = (n) => colori.match(new RegExp(`name="${n}">(#[0-9A-Fa-f]{6})<`))[1].toLowerCase();
  assert.equal(colore('sfondo'), web.background_color);
  assert.equal(colore('barra_stato'), web.theme_color);
  const url = stringhe.match(/name="default_url"[^>]*>([^<]+)</)[1];
  const u = new URL(url);
  assert.ok(manifesto.includes(`android:host="${u.host}"`));
  assert.ok(manifesto.includes(`android:pathPrefix="${u.pathname}"`));
  assert.ok(stringhe.includes(`\\"site\\": \\"${u.origin}\\"`));
});

test('Android: android/ resta fuori dal sito pubblicato', () => {
  const file = leggi('.github/workflows/pages.yml').match(/SITE_FILES="([^"]+)"/)[1].split(/\s+/);
  assert.ok(!file.includes('android'));
});
