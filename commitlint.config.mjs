// Conventional Commits, as before. Dependabot's own commits are the one exception: their subject
// is conventional (`chore(deps): Bump …`, the prefix set in .github/dependabot.yml), but their body
// carries release notes with long lines that `body-max-line-length` would reject. They are
// recognised by the sign-off Dependabot always writes, so no hand-written commit can opt out this
// way by accident.
export default {
    extends: ['@commitlint/config-conventional'],
    ignores: [(message) => /^chore\(deps(?:-dev)?\): bump /i.test(message) && /^Signed-off-by: dependabot\[bot\]/m.test(message)],
};
