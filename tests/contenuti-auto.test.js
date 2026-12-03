import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const wf = readFileSync(path.join(root, '.github/workflows/contenuti-auto.yml'), 'utf8');

test('contenuti-auto: guardie invariate (stesso repo, permessi, concorrenza, timeout, ambito)', () => {
  assert.match(wf, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
  assert.match(wf, /persist-credentials: false/);
  assert.match(wf, /timeout-minutes: 10/);
  assert.match(wf, /cancel-in-progress: true/);
  assert.match(wf, /contents: write/);
  assert.match(wf, /scripts\/solo-contenuti\.mjs/);
  assert.ok(wf.indexOf('solo-contenuti.mjs') < wf.indexOf('npm test'), 'ambito prima dei test');
  assert.ok(wf.indexOf('npm test') < wf.indexOf('Unisci e pubblica'));
  assert.doesNotMatch(wf, /^\s*pull_request_target:/m);
});

test('contenuti-auto: unione e pubblicazione solo via REST, senza GraphQL', () => {
  assert.doesNotMatch(wf, /gh pr merge|gh workflow run/);
  assert.match(wf, /gh api -X PUT "repos\/\$GH_REPO\/pulls\/\$PR_NUMBER\/merge" -f merge_method=squash -f sha="\$HEAD_SHA"/);
  assert.match(wf, /gh api -X DELETE "repos\/\$GH_REPO\/git\/refs\/heads\/\$HEAD_REF"/);
  assert.match(wf, /gh api -X POST "repos\/\$GH_REPO\/actions\/workflows\/pages\.yml\/dispatches" -f ref=main/);
  assert.match(wf, /HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
});

test('contenuti-auto: nuovi tentativi (4, attese 15/30/60), stop su 405/409, salta se già unita', () => {
  assert.match(wf, /ATTESE=\(15 30 60\)/);
  assert.equal((wf.match(/for tentativo in 1 2 3 4/g) || []).length, 2);
  assert.match(wf, /HTTP \(405\|409\)/);
  assert.match(wf, /pulls\/\$PR_NUMBER" --jq \.merged/);
  assert.match(wf, /DELETE[^\n]*\|\| echo/, 'la cancellazione del ramo non fa fallire');
});
