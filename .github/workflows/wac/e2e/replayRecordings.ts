import { createJob } from "../jobs/index.js";
import { ACTION } from "../utils/index.js";
import { WEBINY_BOT_TOKEN } from "../utils/index.js";
import { createCheckWebinyBotTokenSteps } from "../steps/index.js";
import { REPLAY_CACHE_DIR } from "./constants.js";

/*
 * The branch the recordings are committed to, and the PR it is opened as. Rebuilt from `next` on
 * every run, so it never carries anything but the latest recordings.
 */
export const RECORDINGS_BRANCH = "e2e/replay-recordings";

// Where the recordings are downloaded to, and where `next` is checked out.
const RECORDINGS_DIR = "${{ runner.temp }}/e2e-cache";
const BRANCH_DIR = "recordings-branch";

// A replay cache entry's file name: the SHA-256 digest of its key. Used by the copy and by the
// merge check, so both accept the same files.
const CACHE_ENTRY_NAME = "[0-9a-f]{64}\\.json";

interface CreateRecordingsPullRequestJobParams {
    // The jobs that record. Each uploads what it recorded as an `e2e-cache-*` artifact.
    needs: [string, ...string[]];
}

/**
 * Commits the replay recordings the run made to `e2e/replay-recordings`, branched from `next`, and
 * opens a PR into `next` for them, or updates the open one. Merging that PR is what makes later
 * runs replay the steps instead of calling the model.
 *
 * The branch is rebuilt from `next` and force-pushed on every run. Recordings from an earlier run
 * that were never merged are not lost: `next` still lacks them, so this run recorded them again.
 *
 * Pushes and opens the PR with `WEBINY_BOT_TOKEN`, so both show up as webiny-bot. Not with
 * `GITHUB_TOKEN`: a push or PR made with `GITHUB_TOKEN` starts no workflows, so the PR's required
 * checks would never run.
 *
 * Then merges the PR, when every file it changes is a replay cache entry. `next` needs one
 * approving review from someone other than the author, so `GITHUB_TOKEN` approves it (as
 * github-actions) and `WEBINY_BOT_TOKEN` merges it. A PR with any other file is left for a person.
 * The REST API is used for both, not `gh pr review` or `gh pr merge`, for the same read:org reason
 * as the PR update below. Both name the commit this job pushed, so GitHub refuses to approve or
 * merge anything pushed to the branch after it.
 *
 * The merge does not wait for checks. That works because `next` has no required status checks.
 * If one is added, every merge attempt fails until the checks finish, and the PR stays open.
 * A failed merge fails the job on purpose: the red run is what tells a person the PR needs them.
 */
export const createRecordingsPullRequestJob = ({ needs }: CreateRecordingsPullRequestJobParams) =>
    createJob({
        needs,
        name: "Open the replay recordings PR",
        // Also after a failed recording job: tests that passed in it were still recorded.
        if: "${{ !cancelled() }}",
        checkout: false,
        // `GITHUB_TOKEN` approves the PR before it is merged.
        permissions: { "pull-requests": "write" },
        steps: [
            {
                name: "Count recorded entries",
                id: "recordings",
                env: { GH_TOKEN: "${{ secrets.GITHUB_TOKEN }}" },
                run: [
                    "set -euo pipefail",
                    // A recording job uploads an artifact only when it recorded something.
                    'count=$(gh api --paginate "repos/${{ github.repository }}/actions/runs/${{ github.run_id }}/artifacts" \\',
                    "  --jq '.artifacts[].name' | grep -c '^e2e-cache-' || true)",
                    'echo "count=$count" >> "$GITHUB_OUTPUT"',
                    'if [ "$count" -eq 0 ]; then',
                    '  echo "::notice::Nothing was recorded. Every agent step already has a recording that replays."',
                    "fi"
                ].join("\n")
            },
            ...createCheckWebinyBotTokenSteps({
                makes: "recordings PR",
                if: "steps.recordings.outputs.count != '0'"
            }),
            {
                name: "Download recordings",
                if: "steps.recordings.outputs.count != '0'",
                uses: ACTION.downloadArtifact,
                with: {
                    pattern: "e2e-cache-*",
                    /*
                     * Each artifact goes to its own folder, `<path>/<artifact name>/`, except
                     * when only one artifact matches: the action then extracts it into `<path>`
                     * itself. Not
                     * `merge-multiple`: SQLite and Postgres can record the same step, and the
                     * action extracts the artifacts in parallel. Two twins of different lengths
                     * written to one path at once left a torn file, the shorter twin followed by
                     * the tail of the longer one. The copy below keeps one twin per key.
                     */
                    path: RECORDINGS_DIR
                }
            },
            {
                name: "Check out next",
                if: "steps.recordings.outputs.count != '0'",
                uses: ACTION.checkout,
                with: {
                    ref: "next",
                    token: WEBINY_BOT_TOKEN,
                    path: BRANCH_DIR
                }
            },
            {
                name: "Commit recordings and open the PR",
                if: "steps.recordings.outputs.count != '0'",
                "working-directory": BRANCH_DIR,
                env: {
                    GH_TOKEN: WEBINY_BOT_TOKEN,
                    APPROVE_TOKEN: "${{ secrets.GITHUB_TOKEN }}",
                    REPO: "${{ github.repository }}",
                    BRANCH: RECORDINGS_BRANCH,
                    RECORDINGS: RECORDINGS_DIR,
                    RUN_URL:
                        "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"
                },
                run: [
                    "set -euo pipefail",
                    "shopt -s nullglob",
                    "",
                    `mkdir -p ${REPLAY_CACHE_DIR}`,
                    "# One folder per artifact, or the files straight in $RECORDINGS when only one artifact",
                    "# was downloaded. A key recorded by both SQLite and Postgres has a twin in each folder,",
                    "# and either recording is valid, so the first one copied is kept.",
                    'copied=" "',
                    'for file in "$RECORDINGS"/* "$RECORDINGS"/*/*; do',
                    '  if [[ -d "$file" ]]; then',
                    "    continue",
                    "  fi",
                    '  name=$(basename "$file")',
                    "  # Entry files are named by a SHA-256 key digest. Anything else did not come from the",
                    "  # replay cache, so it is not copied.",
                    `  if [[ ! "$name" =~ ^${CACHE_ENTRY_NAME}$ ]]; then`,
                    '    echo "::warning::Skipping $name: not a replay cache entry."',
                    "    continue",
                    "  fi",
                    '  if [[ "$copied" == *" $name "* ]]; then',
                    "    continue",
                    "  fi",
                    "  # A file that is not valid JSON would fail `yarn format:check` on next, and a run",
                    "  # reads it as a miss anyway.",
                    `  if ! node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$file" 2>/dev/null; then`,
                    '    echo "::warning::Skipping $name: not valid JSON."',
                    "    continue",
                    "  fi",
                    `  cp "$file" "${REPLAY_CACHE_DIR}/$name"`,
                    '  copied+="$name "',
                    "done",
                    "",
                    `git add ${REPLAY_CACHE_DIR}`,
                    "if git diff --cached --quiet; then",
                    '  echo "::notice::next already has these recordings."',
                    "  exit 0",
                    "fi",
                    "",
                    "# One line per entry, naming the test it belongs to, for the PR body.",
                    'entries=""',
                    "while read -r status path; do",
                    "  # testId is URI-encoded, with `::` between file, describe and test title.",
                    '  test_id=$(node -e \'const { payload } = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); console.log(decodeURIComponent(payload.recordedFor.testId).replaceAll("::", " > "))\' "$path" 2>/dev/null || echo "(unreadable entry)")',
                    '  case "$status" in A) what="added" ;; *) what="changed" ;; esac',
                    "  entries+=\"- $what: $test_id\"$'\\n'",
                    "done < <(git diff --cached --name-status)",
                    "count=$(git diff --cached --name-only | wc -l | tr -d ' ')",
                    "",
                    'git config user.name "webiny-bot"',
                    'git config user.email "webiny-bot@webiny.com"',
                    'git checkout -q -B "$BRANCH"',
                    'git commit -q -m "test(e2e): add $count replay recording(s)" -m "Recorded by $RUN_URL"',
                    'git push -q --force origin "HEAD:$BRANCH"',
                    "sha=$(git rev-parse HEAD)",
                    "",
                    "body_file=$(mktemp)",
                    "{",
                    '  echo "Replay recordings made by $RUN_URL, on a freshly installed licensed standalone project (SQLite and Postgres)."',
                    '  echo ""',
                    '  echo "Each entry stores the actions one \\`agent.act\\` step took, so later runs replay them instead of calling the model. Merging this PR is what makes \\`/e2e\\` and later recording runs use them."',
                    '  echo ""',
                    '  echo "$entries"',
                    '  echo "This branch is rebuilt from \\`next\\` on every recording run, so don\'t push to it."',
                    '} > "$body_file"',
                    "",
                    'title="test(e2e): add replay recordings"',
                    'pr=$(gh pr list --head "$BRANCH" --base next --state open --json number --jq ".[0].number // empty")',
                    'if [ -n "$pr" ]; then',
                    "  # Not `gh pr edit`: it also reads the PR's teams and projects through GraphQL,",
                    "  # which needs the read:org scope that the token may not have.",
                    '  url=$(gh api --method PATCH "repos/${{ github.repository }}/pulls/$pr" \\',
                    '    -f title="$title" -F body=@"$body_file" --jq .html_url)',
                    "else",
                    '  url=$(gh pr create --head "$BRANCH" --base next --title "$title" --body-file "$body_file")',
                    "fi",
                    "",
                    'echo "## Replay recordings" >> "$GITHUB_STEP_SUMMARY"',
                    'echo "$count new or changed recording(s): $url" >> "$GITHUB_STEP_SUMMARY"',
                    "",
                    'pr="${url##*/}"',
                    "",
                    "# Only replay cache entries are merged without a person looking at them.",
                    "# Listed on its own line, so `set -e` stops the job if the request fails. Inside the",
                    "# pipe below, `|| true` would hide that failure and the PR would merge unchecked.",
                    'files=$(gh api --paginate "repos/$REPO/pulls/$pr/files" --jq ".[].filename")',
                    `others=$(echo "$files" | grep -Ev '^${REPLAY_CACHE_DIR}/${CACHE_ENTRY_NAME}$' || true)`,
                    'if [ -n "$others" ]; then',
                    '  echo "::warning::The PR changes files other than replay cache entries, so it was not merged:"',
                    '  echo "$others"',
                    '  echo "Not merged: it changes files other than replay cache entries." >> "$GITHUB_STEP_SUMMARY"',
                    "  exit 0",
                    "fi",
                    "",
                    'GH_TOKEN="$APPROVE_TOKEN" gh api --method POST "repos/$REPO/pulls/$pr/reviews" \\',
                    '  -f commit_id="$sha" -f event=APPROVE \\',
                    '  -f body="Only replay cache entries. Approved and merged by $RUN_URL." > /dev/null',
                    "",
                    "# Right after a push, GitHub may still be working out whether the PR can merge, and",
                    "# refuses the merge until it has. Try a few times before giving up.",
                    "for attempt in 1 2 3 4 5; do",
                    '  if gh api --method PUT "repos/$REPO/pulls/$pr/merge" -f sha="$sha" -f merge_method=squash \\',
                    '    -f commit_title="$title (#$pr)" > /dev/null; then',
                    '    echo "Merged." >> "$GITHUB_STEP_SUMMARY"',
                    "    exit 0",
                    "  fi",
                    "  sleep 10",
                    "done",
                    'echo "::error::Could not merge $url."',
                    "exit 1"
                ].join("\n")
            }
        ]
    });
