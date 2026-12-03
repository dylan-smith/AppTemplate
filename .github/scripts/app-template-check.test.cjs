// Run with: node --test ".github/scripts/*.test.cjs"
const test = require('node:test');
const assert = require('node:assert/strict');
const { check } = require('./app-template-check.cjs');

const doc = [
  '# App template',
  '',
  '## Shared paths',
  '',
  'One pattern a line, where `*` matches within a folder and `!` takes paths back out.',
  '',
  '```text',
  'AGENTS.md',
  '.github/**',
  '!.github/scripts/preview-seed-data.json',
  'frontend/*',
  'frontend/src/pages/Project*.tsx',
  '```',
].join('\n');

const body = (answer) =>
  [
    '## Description',
    '',
    'Something.',
    '',
    '## App template',
    '',
    '<!-- Link the dylan-smith/AppTemplate PR or issue, or write "Not needed:" and a reason. -->',
    answer,
    '',
    '## Type of change',
    '',
    '- [ ] Bug fix',
  ].join('\n');

test('a PR that changes a shared part and leaves the line empty fails, saying what to fill in', () => {
  const message = check({ doc, body: body(''), files: ['AGENTS.md', 'backend/Widgets/Widget.cs'] });

  assert.match(message, /AGENTS\.md/);
  assert.doesNotMatch(message, /Widget\.cs/);
  assert.match(message, /## App template/);
  assert.match(message, /Not needed:/);
  assert.match(message, /docs\/agents\/app-template\.md/);
});

test('a PR that changes only unshared code passes without the line', () => {
  const files = ['backend/Widgets/Widget.cs', 'frontend/src/pages/WidgetRows.tsx', 'docs/AGENTS.md'];

  assert.equal(check({ doc, body: 'No sections at all.', files }), null);
  assert.equal(check({ doc, body: null, files }), null);
});

test('a link to the template PR or issue that carries the change answers the line', () => {
  for (const answer of [
    'dylan-smith/AppTemplate#19',
    'Carried by https://github.com/dylan-smith/AppTemplate/pull/19.',
    'Filed as https://github.com/dylan-smith/AppTemplate/issues/20',
  ]) {
    assert.equal(check({ doc, body: body(answer), files: ['AGENTS.md'] }), null, answer);
  }
});

test('"not needed" with a reason answers the line', () => {
  for (const answer of ['Not needed: this app only', 'not needed - wording of this app', 'Not needed (seed data)']) {
    assert.equal(check({ doc, body: body(answer), files: ['AGENTS.md'] }), null, answer);
  }
});

test('an answer that names no template PR or issue and gives no reason fails', () => {
  const unanswered = ['Not needed', 'Not needed:', 'Yes', '#19', 'dylan-smith/Elsewhere#19', 'Not sure it is not needed', 'Not needed\n\nSee below'];
  for (const answer of unanswered) {
    assert.notEqual(check({ doc, body: body(answer), files: ['AGENTS.md'] }), null, answer);
  }
});

test('an answer under another heading, or only in the comment, does not count', () => {
  const elsewhere = body('').replace('Something.', 'Not needed: nothing shared');

  assert.notEqual(check({ doc, body: elsewhere, files: ['AGENTS.md'] }), null);
});

test('the line can be the last section of the description', () => {
  const last = '## App template\r\n\r\nNot needed: this app only\r\n';

  assert.equal(check({ doc, body: last, files: ['AGENTS.md'] }), null);
});

test('shared paths follow the patterns: * within a folder, ** across folders, ! to take paths back out', () => {
  const shared = (file) => check({ doc, body: '', files: [file] }) !== null;

  assert.equal(shared('.github/workflows/ci.yml'), true);
  assert.equal(shared('.github/scripts/preview-seed-data.json'), false);
  assert.equal(shared('frontend/eslint.config.js'), true);
  assert.equal(shared('frontend/src/main.tsx'), false);
  assert.equal(shared('frontend/src/pages/ProjectsPage.tsx'), true);
  assert.equal(shared('frontend/src/pages/WidgetRows.tsx'), false);
  assert.equal(shared('AGENTSxmd'), false);
});

test("the repo's own doc lists its shared paths", () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const real = fs.readFileSync(path.join(__dirname, '../../docs/agents/app-template.md'), 'utf8');
  const shared = (file) => check({ doc: real, body: '', files: [file] }) !== null;

  assert.equal(shared('AGENTS.md'), true);
  assert.equal(shared('.github/workflows/ci.yml'), true);
  assert.equal(shared('infra/main.bicep'), true);
  assert.equal(shared('frontend/package-lock.json'), false);
  assert.equal(shared('LICENSE'), false);
});

test('a doc without the shared paths block is an error, not a pass', () => {
  assert.throws(() => check({ doc: '# App template', body: '', files: ['AGENTS.md'] }), /Shared paths/);
});
