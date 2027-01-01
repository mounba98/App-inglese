import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
const pages = readFileSync(path.join(root, '.github/workflows/pages.yml'), 'utf8');

test('sw.js: il segnaposto __VERSIONE__ compare esattamente una volta', () => {
  assert.equal(sw.split('__VERSIONE__').length - 1, 1);
  assert.match(sw, /const CACHE = 'inglese-__VERSIONE__';/);
});

test('pages.yml: ogni percorso copiato esiste', () => {
  const m = pages.match(/SITE_FILES="([^"]+)"/);
  assert.ok(m, 'riga SITE_FILES non trovata');
  const files = m[1].split(/\s+/).filter(Boolean);
  assert.ok(files.length > 0);
  for (const f of files) assert.ok(existsSync(path.join(root, f)), `manca ${f}`);
  for (const f of ['index.html', 'privacy.html', 'sw.js', 'src', 'content', 'icons']) assert.ok(files.includes(f), f);
});

test('pages.yml: ha workflow_dispatch e il segnaposto è sostituito solo in sw.js', () => {
  assert.match(pages, /^\s*workflow_dispatch:/m);
  assert.match(pages, /sed -i .*_site\/sw\.js/);
});

test('pages.yml: genera l\'audio con Piper in _site/audio, con voce in cache', () => {
  assert.match(pages, /actions\/setup-python@v5/);
  assert.match(pages, /python-version: '3\.11'/);
  assert.match(pages, /pip install piper-tts==1\.8\.0/);
  assert.match(pages, /actions\/cache@v4/);
  // La voce si legge da content/corso.json (con default) e non è scritta a mano nei passaggi.
  assert.match(pages, /content\/corso\.json/);
  assert.match(pages, /voce_piper/);
  assert.match(pages, /or 'en_US-ljspeech-high'/);
  assert.match(pages, /key: piper-voce-\$\{\{ steps\.corso\.outputs\.voce \}\}/);
  assert.match(pages, /voci\/\$VOCE\.onnx/);
  assert.ok(!/voci\/en_US/.test(pages), 'voce scritta a mano');
  assert.match(pages, /rhasspy\/piper-voices\/resolve\/main\/en\/en_US\/ljspeech\/high/);
  assert.match(pages, /scripts\/genera_audio\.py _site\/audio /);
});

test('pages.yml: due job, build carica l\'artefatto e deploy lo pubblica con un secondo tentativo', () => {
  const iDeploy = pages.search(/^  deploy:/m);
  assert.ok(pages.search(/^  build:/m) >= 0 && iDeploy > pages.search(/^  build:/m));
  const build = pages.slice(0, iDeploy);
  const deploy = pages.slice(iDeploy);
  assert.match(build, /actions\/upload-pages-artifact@v3/);
  assert.ok(!/deploy-pages/.test(build.replace(/#.*$/gm, '')));
  assert.match(build, /contents: read/);
  assert.match(deploy, /needs: build/);
  assert.match(deploy, /name: github-pages/);
  assert.match(deploy, /pages: write/);
  assert.match(deploy, /id-token: write/);
  assert.equal(deploy.split('actions/deploy-pages@v4').length - 1, 2);
  assert.match(deploy, /sleep 30/);
  assert.match(deploy, /id: deployment2/);
});

test('privacy.html: pagina autonoma (niente script né risorse esterne), in italiano e in inglese', () => {
  const p = readFileSync(path.join(root, 'privacy.html'), 'utf8');
  assert.ok(!/<script|<link|<img|<iframe|@import|url\(/i.test(p), 'script o risorsa caricata');
  assert.match(p, /<html lang="it">/);
  assert.match(p, /id="english"/);
  assert.match(p, /Contatto: in arrivo/);
});

test('test.yml: la prova nel browser è un job a parte, con Playwright a versione fissa e fuori da package.json', () => {
  const t = readFileSync(path.join(root, '.github/workflows/test.yml'), 'utf8');
  assert.match(t, /^  browser:/m);
  assert.match(t, /npm install --no-save --no-package-lock playwright@\d+\.\d+\.\d+/);
  assert.match(t, /playwright install --with-deps chromium/);
  assert.match(t, /node tests-browser\/percorso\.mjs/);
  assert.match(t, /node tests-browser\/rete\.mjs/);
  assert.match(t, /timeout-minutes: /);
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});

test('pages.yml: cache degli audio ripristinata prima e salvata dopo, solo da main', () => {
  const restore = pages.indexOf('actions/cache/restore@v4');
  const genera = pages.indexOf('scripts/genera_audio.py _site/audio');
  const save = pages.indexOf('actions/cache/save@v4');
  assert.ok(restore > 0 && genera > restore && save > genera);
  assert.match(pages, /genera_audio\.py _site\/audio "voci\/\$VOCE\.onnx" --cache cache-audio/);
  assert.match(pages, /prefisso=audio-\$VOCE-\$VERSIONE-/);
  assert.match(pages, /restore-keys: \$\{\{ steps\.audio\.outputs\.prefisso \}\}\n/);
  const chiave = 'key: ${{ steps.audio.outputs.prefisso }}${{ github.run_id }}-${{ github.run_attempt }}';
  assert.equal(pages.split(chiave).length - 1, 2);
  assert.match(pages, /if: always\(\) && github\.ref == 'refs\/heads\/main' && hashFiles\('cache-audio\/\*\.mp3'\) != ''/);
  assert.ok(!/SITE_FILES="[^"]*cache-audio/.test(pages));
});

test('genera_audio.py: la versione del generatore cita la versione di Piper installata', () => {
  const py = readFileSync(path.join(root, 'scripts/genera_audio.py'), 'utf8');
  const piper = pages.match(/piper-tts==([\d.]+)/)[1];
  assert.ok(py.match(/VERSIONE_GENERATORE = "([^"]+)"/)[1].includes(`piper${piper}`));
});
