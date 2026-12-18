/*
 * Shell snippets that keep the sections of a release PR body up to date: the "Latest beta" section
 * written by `/beta`, the "Latest alpha" section written by `/alpha`, and the "Released" section the
 * beta section turns into once "latest" is out.
 *
 * They are written in bash rather than a Node script: the workflow file comes from `next`, but the
 * code it checks out is the release branch, which may predate any script added here.
 *
 * Nothing here calls `exit`. The snippets are pasted into steps that go on to do other things.
 */

import { WEBINY_BOT_TOKEN } from "../utils/index.js";

export interface PrBodySection {
    name: string;
    start: string;
    end: string;
}

const section = (name: string): PrBodySection => ({
    name,
    start: `<!-- ${name}:start -->`,
    end: `<!-- ${name}:end -->`
});

/*
 * Replaced on every `/beta` run, then by "Released". `v6_fullRelease` writes a placeholder between
 * the markers when it opens the PR.
 */
export const BETA_SECTION = section("beta-release");

// Replaced on every `/alpha` run and dropped once "latest" is out. It has no placeholder.
export const ALPHA_SECTION = section("alpha-release");

/*
 * The token release runs write the PR body and their status comment with, so both show up as
 * webiny-bot. `/alpha` and `/beta` also post the status comment with it (`commentToken`), because
 * a comment can only be edited by the account that posted it.
 *
 * It is a PAT, so the job's `permissions` block does not limit what it can do.
 */
export const RELEASE_STATUS_TOKEN = WEBINY_BOT_TOKEN;

// Env a step needs to rewrite the PR body, on top of whatever variables its markdown uses.
export const prBodyEnv = {
    GH_TOKEN: RELEASE_STATUS_TOKEN,
    REPO: "${{ github.repository }}",
    PR_NUMBER: "${{ github.event.issue.number }}"
};

// Markdown lines shared by every section. They expect `SHORT_SHA`, `PR_SHA` and `REPO` in the shell.
export const commitLink = "[`${SHORT_SHA}`](https://github.com/${REPO}/commit/${PR_SHA})";
export const installCommand = (version: string) =>
    "`npx create-webiny-project@" + version + " webiny-$(echo " + version + " | tr . -)`";

/*
 * Writes markdown to a file through an unquoted heredoc, so `${VAR}` expands. Backticks would be
 * command substitution in there, so each one is swapped for `${B}`, which expands to a literal
 * backtick and is not parsed again.
 */
export const writeMarkdown = (file: string, lines: string[]) => [
    "B='`'",
    `cat > ${file} <<EOF`,
    ...lines.map(line => line.replace(/`/g, "${B}")),
    "EOF"
];

const stripSection = (target: PrBodySection) =>
    `awk '/${target.start}/{skip=1} !skip{print} /${target.end}/{skip=0}'`;

/*
 * Puts the section at the top of the PR body, dropping the previous one wherever it was. Sections
 * in `remove` are dropped too, for one that the new section makes out of date.
 */
export const replacePrBodySection = (
    target: PrBodySection,
    lines: string[],
    remove: PrBodySection[] = []
) => {
    const file = `/tmp/${target.name}.md`;
    const strip = [target, ...remove].map(stripSection).join(" | ");

    return [
        ...writeMarkdown(file, [target.start, ...lines, target.end]),
        `gh api "repos/$REPO/pulls/$PR_NUMBER" --jq '.body // ""' > /tmp/pr-body.md`,
        `cat /tmp/pr-body.md | ${strip} \\`,
        "  | sed '/./,$!d' > /tmp/pr-body-rest.md",
        `{ cat ${file}; echo; cat /tmp/pr-body-rest.md; } > /tmp/pr-body-new.md`,
        'gh api -X PATCH "repos/$REPO/pulls/$PR_NUMBER" --field body=@/tmp/pr-body-new.md > /dev/null'
    ].join("\n");
};
