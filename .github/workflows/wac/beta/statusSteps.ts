import { prBodyEnv, writeMarkdown } from "../release/prBodySteps.js";

/*
 * Shell snippets that keep a `/beta` run's PR comment up to date. The PR body is handled by
 * `release/prBodySteps.ts`.
 *
 * Neither snippet calls `exit`. They are pasted into steps that go on to do other things, including
 * the guard in front of the "latest" release, which must still fail after reporting why.
 */

// Env every status step needs, on top of whatever variables its markdown uses.
export const statusEnv = {
    ...prBodyEnv,
    COMMENT_ID: "${{ needs.checkComment.outputs.comment-id }}",
    RUN_URL: "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"
};

/*
 * Replaces the body of the comment the run posted when it started. There is none when the
 * `checkComment` job failed (e.g. the commenter lacks write access).
 */
export const replaceComment = (lines: string[]) =>
    [
        ...writeMarkdown("/tmp/beta-comment.md", lines),
        'if [ -n "$COMMENT_ID" ]; then',
        '  gh api -X PATCH "repos/$REPO/issues/comments/$COMMENT_ID" --field body=@/tmp/beta-comment.md > /dev/null',
        "else",
        '  echo "No status comment to update."',
        "fi"
    ].join("\n");
