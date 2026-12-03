// Fails a pull request that changes a part of the repo shared with the app template and doesn't say, under
// "## App template" in its description, whether the template needs the change too. The shared paths are the
// ones listed in docs/agents/app-template.md.
// Run from actions/github-script, which passes in `github`, `context` and `core`.
const fs = require('fs');

const TEMPLATE_REPO = 'dylan-smith/AppTemplate';
const DOC = 'docs/agents/app-template.md';

// The patterns in the doc's "Shared paths" code block, one per line. `*` matches within a folder, `**` across
// folders, and a line starting with `!` takes paths back out.
function sharedPatterns(doc) {
  const block = /^## Shared paths$[\s\S]*?^```.*\n([\s\S]*?)^```/m.exec(doc.replace(/\r/g, ''));
  if (!block) throw new Error(`${DOC} has no code block under "## Shared paths".`);
  return block[1]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ excludes: line.startsWith('!'), regex: globToRegex(line.replace(/^!/, '')) }));
}

function globToRegex(glob) {
  const source = glob
    .split(/(\*\*|\*)/)
    .map((part) => (part === '**' ? '.*' : part === '*' ? '[^/]*' : part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')))
    .join('');
  return new RegExp(`^${source}$`);
}

// The last pattern that matches a path decides, as in a .gitignore.
function isShared(path, patterns) {
  const last = patterns.findLast((pattern) => pattern.regex.test(path));
  return last !== undefined && !last.excludes;
}

// What the author wrote under "## App template", without the template's own comment.
function answerSection(body) {
  const section = /^#+[ \t]*App template[ \t]*$([\s\S]*?)(?=^#+[ \t]|(?![\s\S]))/im.exec(body.replace(/\r/g, ''));
  return section ? section[1].replace(/<!--[\s\S]*?-->/g, '').trim() : '';
}

function isAnswered(text) {
  const link = new RegExp(`${TEMPLATE_REPO}(#\\d+|/(pull|issues)/\\d+)`, 'i');
  // "Not needed" opens the answer and a reason follows it on the same line.
  return link.test(text) || /^\W*not needed\b[ \t:,.(-]*\w{2}/i.test(text);
}

// The message to fail the pull request with, or null when it passes.
function check({ doc, body, files }) {
  const patterns = sharedPatterns(doc);
  const shared = files.filter((file) => isShared(file, patterns));
  if (shared.length === 0 || isAnswered(answerSection(body ?? ''))) return null;
  return [
    `This pull request changes parts of the repo that are shared with the app template (${TEMPLATE_REPO}):`,
    '',
    ...shared.map((file) => `- ${file}`),
    '',
    'Say whether the template needs the same change. Under "## App template" in the pull request description, write one of:',
    '',
    `- a link to the ${TEMPLATE_REPO} pull request or issue that carries the change, such as ${TEMPLATE_REPO}#12`,
    '- "Not needed:" and a reason of a few words',
    '',
    `The check runs again when the description is edited. ${DOC} lists the shared parts.`,
  ].join('\n');
}

async function run({ github, context, core }) {
  const pull = { ...context.repo, pull_number: context.payload.pull_request.number };
  // Read the description now rather than from the event, so re-running the job sees an edited one.
  const { data } = await github.rest.pulls.get(pull);
  const changed = await github.paginate(github.rest.pulls.listFiles, { ...pull, per_page: 100 });
  // A renamed file counts under both its names.
  const files = changed.flatMap((file) => [file.filename, file.previous_filename].filter(Boolean));
  const message = check({ doc: fs.readFileSync(DOC, 'utf8'), body: data.body, files });
  if (message) core.setFailed(message);
}

module.exports = run;
module.exports.check = check;
