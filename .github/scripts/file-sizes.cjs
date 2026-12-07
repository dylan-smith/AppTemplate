// Reports the code files a change touches that are over the size at which AGENTS.md says to split a file, with
// their line counts before and after. It is a prompt to split, not a check: nothing fails whatever it finds.
// Run it before pushing with `node .github/scripts/file-sizes.cjs [base]`, where base defaults to origin/main
// and uncommitted changes count. CI posts the same report on the pull request (file-sizes-comment.cjs).
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Keep these in step with the convention in AGENTS.md.
const SOURCE_THRESHOLD = 400;
const TEST_THRESHOLD = 600;

const root = path.resolve(__dirname, '../..');

// The line count past which a file should be split, or null for a file that isn't backend or frontend code.
function threshold(file) {
  if (!/^backend\/.*\.cs$|^frontend\/.*\.tsx?$/.test(file)) {
    return null;
  }
  const isTest = /^backend\/[^/]*\.Tests\/|^frontend\/(e2e|src\/test)\/|\/fixtures\.ts$|\.(test|spec)\.tsx?$/.test(file);
  return isTest ? TEST_THRESHOLD : SOURCE_THRESHOLD;
}

function lineCount(text) {
  if (text === '') {
    return 0;
  }
  const newlines = text.split('\n').length - 1;
  return text.endsWith('\n') ? newlines : newlines + 1;
}

function git(...args) {
  return execFileSync('git', ['-c', 'core.quotepath=off', ...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

// Each code file that differs from where the branch left base, as { file, threshold, before, after }. A new
// file has a null before, a renamed one is compared with the file it was, and a deleted one is left out.
function changedFiles(base) {
  const mergeBase = git('merge-base', base, 'HEAD').trim();
  const changes = git('diff', '--name-status', '-M', mergeBase)
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t'))
    .filter(([status]) => !status.startsWith('D'))
    .map(([status, first, second]) => ({ file: second ?? first, previous: status.startsWith('A') ? null : first }));
  const untracked = git('ls-files', '--others', '--exclude-standard')
    .split('\n')
    .filter(Boolean)
    .map((file) => ({ file, previous: null }));
  return [...changes, ...untracked]
    .filter(({ file }) => threshold(file) !== null)
    .map(({ file, previous }) => ({
      file,
      threshold: threshold(file),
      before: previous === null ? null : lineCount(git('show', `${mergeBase}:${previous}`)),
      after: lineCount(fs.readFileSync(path.join(root, file), 'utf8')),
    }));
}

function change({ before, after }) {
  if (before === null) {
    return 'new file';
  }
  if (after === before) {
    return 'no change';
  }
  return after > before ? `+${after - before}` : `−${before - after}`;
}

// The report as Markdown, or null when no changed file is over its threshold.
function report(files) {
  const over = files.filter((f) => f.after > f.threshold).sort((a, b) => a.file.localeCompare(b.file));
  if (over.length === 0) {
    return null;
  }
  const rows = over.map((f) => `| \`${f.file}\` | ${f.threshold} | ${f.before ?? '—'} | ${f.after} | ${change(f)} |`);
  return [
    '## Files over their size threshold',
    `This change touches files that are past the size at which \`AGENTS.md\` says to split one: ${SOURCE_THRESHOLD} lines for source and ${TEST_THRESHOLD} for tests. Split them by concern in this change, or say in the pull request description why not. No check fails because of this.`,
    ['| File | Threshold | Before | After | Change |', '| --- | --- | --- | --- | --- |', ...rows].join('\n'),
  ].join('\n\n');
}

module.exports = { changedFiles, report };

if (require.main === module) {
  const base = process.argv[2] ?? 'origin/main';
  console.log(report(changedFiles(base)) ?? 'No code file this change touches is over its size threshold.');
}
