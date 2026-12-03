// Creates or updates the PR comment that lists the code files the PR touches that are over their size
// threshold (see file-sizes.cjs), and deletes it once there are none. Run from actions/github-script, which
// passes in `github` and `context`, in a full-history checkout of the PR. BASE_REF is the PR's base branch.
const { changedFiles, report } = require('./file-sizes.cjs');

module.exports = async ({ github, context }) => {
  const marker = '<!-- apptemplate-file-sizes -->';
  const sizes = report(changedFiles(`origin/${process.env.BASE_REF}`));

  const { owner, repo } = context.repo;
  const issue_number = context.issue.number;
  const comments = await github.paginate(github.rest.issues.listComments, { owner, repo, issue_number });
  const existing = comments.find((c) => c.user.type === 'Bot' && c.body.startsWith(marker));
  if (sizes === null) {
    if (existing) {
      await github.rest.issues.deleteComment({ owner, repo, comment_id: existing.id });
    }
    return;
  }
  const body = `${marker}\n\n${sizes}`;
  if (existing) {
    await github.rest.issues.updateComment({ owner, repo, comment_id: existing.id, body });
  } else {
    await github.rest.issues.createComment({ owner, repo, issue_number, body });
  }
};
