import type { NormalJob } from "github-actions-wac";
import { ACTION } from "../utils/index.js";
import { REPLAY_CACHE_DIR } from "./constants.js";
import { STANDALONE_ADMIN_URL } from "./constants.js";
import { STANDALONE_API_URL } from "./constants.js";
import { createE2eSummaryStep, E2E_CLEAR_SUMMARY, E2E_REPORTER_ARGS } from "./e2eReport.js";
import { E2E_TAG_ARGS } from "./e2eTagArgs.js";

/**
 * The AI tests need AI Power-Ups, which is license-gated: without a WCP license the settings screen
 * is never registered. The CLI fetches the license from these two at build time, and the API, which
 * is started directly with `node start.mjs`, derives it from the same pair at runtime. Hence both
 * the build step and the start step get them.
 *
 * Only the dedicated AI job gets these. The regular standalone jobs stay unlicensed, so `/e2e` keeps
 * covering a project without WCP.
 */
export const AI_E2E_LICENSE_ENV: Record<string, string> = {
    WEBINY_PROJECT_ID: "${{ secrets.E2E_WEBINY_PROJECT_ID }}",
    WEBINY_PROJECT_API_KEY: "${{ secrets.E2E_WEBINY_PROJECT_API_KEY }}"
};

interface CreateAiE2eStepsParams {
    workingDirectory: string;
    artifactName: string;
    /*
     * Record replay steps, and upload what this run added or changed under this artifact name.
     * Only the scheduled recording workflow (recordReplayCache.wac.ts) sets it. `/e2e` only reads
     * the committed recordings.
     */
    recordCacheArtifactName?: string;
    // This job's slice of the suite, as `--shard` takes it, e.g. `2/3`.
    shard: string;
    /*
     * Expression for the area tags to run, comma-separated and already validated (`/e2e <area>`,
     * selectE2eAreas.ts). Empty, or unset, runs every test the other filters leave.
     */
    tags?: string;
}

/**
 * Runs after the installation test, which creates the admin user the tests sign in with
 * (`admin@webiny.com`, the e2e config's default).
 */
export const createAiE2eSteps = ({
    workingDirectory,
    artifactName,
    recordCacheArtifactName,
    shard,
    tags
}: CreateAiE2eStepsParams): NonNullable<NormalJob["steps"]> => {
    const record = recordCacheArtifactName !== undefined;
    const steps = createRunSteps({ workingDirectory, artifactName, shard, record, tags });

    if (recordCacheArtifactName) {
        const uploadSteps = createUploadRecordingsSteps({
            workingDirectory,
            artifactName: recordCacheArtifactName
        });
        steps.push(...uploadSteps);
    }

    return steps;
};

const createRunSteps = ({
    workingDirectory,
    artifactName,
    shard,
    record,
    tags
}: {
    workingDirectory: string;
    artifactName: string;
    shard: string;
    record: boolean;
    tags?: string;
}): NonNullable<NormalJob["steps"]> => {
    const env: Record<string, string> = {
        ANTHROPIC_API_KEY: "${{ secrets.E2E_ANTHROPIC_API_KEY }}",
        E2E_ADMIN_URL: STANDALONE_ADMIN_URL,
        E2E_API_URL: STANDALONE_API_URL,
        E2E_TELEMETRY_DISABLED: "1"
    };
    /*
     * Record from this freshly installed project: a step that misses or is handed back to the
     * model, and then passes, is written to e2e/cache/.
     */
    if (record) {
        env.E2E_CACHE_MODE = "read-write";
    }
    if (tags) {
        env.E2E_TAGS = tags;
    }

    return createRunStepList({ workingDirectory, artifactName, shard, env, tags: Boolean(tags) });
};

const createRunStepList = ({
    workingDirectory,
    artifactName,
    shard,
    env,
    tags
}: {
    workingDirectory: string;
    artifactName: string;
    shard: string;
    env: Record<string, string>;
    // Pass `E2E_TAGS` to `--tag`.
    tags: boolean;
}): NonNullable<NormalJob["steps"]> => [
    {
        name: "AI E2E - run tests",
        id: "ai-e2e-tests",
        "working-directory": workingDirectory,
        env,
        run: [
            E2E_CLEAR_SUMMARY,
            // `/e2e` runs this workflow from the default branch against any PR, including ones
            // branched before `e2e/` existed.
            "if [ ! -f e2e/e2e.config.ts ]; then",
            '  echo "::notice::This branch has no e2e/ folder. Skipping the AI E2E tests."',
            "  exit 0",
            "fi",
            // A shard can select nothing when there are fewer test files than shards, which is not
            // a failure.
            [
                "yarn e2e --exclude-tag installation",
                ...(tags ? [E2E_TAG_ARGS] : []),
                `--shard ${shard} --pass-with-no-tests ${E2E_REPORTER_ARGS}`
            ].join(" ")
        ].join("\n")
    },
    createE2eSummaryStep({ workingDirectory, title: "AI E2E - tests", runStepId: "ai-e2e-tests" }),
    {
        // Report, screenshots and traces, pass or fail.
        name: "AI E2E - upload results",
        if: "always()",
        uses: ACTION.uploadArtifactV6,
        with: {
            name: artifactName,
            "retention-days": 7,
            "if-no-files-found": "ignore",
            "include-hidden-files": true,
            path: `${workingDirectory}/e2e/.e2e`
        }
    }
];

const createUploadRecordingsSteps = ({
    workingDirectory,
    artifactName
}: {
    workingDirectory: string;
    artifactName: string;
}): NonNullable<NormalJob["steps"]> => [
    {
        /*
         * Only what this run added or changed, so an artifact exists only when there is something
         * to commit. Entry files are named by key digest, so they never contain spaces.
         */
        name: "AI E2E - collect new replay recordings",
        id: "e2e-cache",
        if: "always()",
        "working-directory": workingDirectory,
        run: [
            'mkdir -p "$RUNNER_TEMP/e2e-cache"',
            `git status --porcelain --untracked-files=all -- ${REPLAY_CACHE_DIR} | awk '{ print $2 }' |`,
            '  while read -r file; do cp "$file" "$RUNNER_TEMP/e2e-cache/"; done',
            'count=$(find "$RUNNER_TEMP/e2e-cache" -type f | wc -l | tr -d " ")',
            'echo "count=$count" >> "$GITHUB_OUTPUT"',
            'if [ "$count" -gt 0 ]; then',
            '  echo "## Replay cache" >> "$GITHUB_STEP_SUMMARY"',
            '  echo "Recorded $count new or changed replay entries." >> "$GITHUB_STEP_SUMMARY"',
            "fi"
        ].join("\n")
    },
    {
        name: "AI E2E - upload new replay recordings",
        if: "always() && steps.e2e-cache.outputs.count != '0'",
        uses: ACTION.uploadArtifact,
        with: {
            name: artifactName,
            "retention-days": 30,
            "if-no-files-found": "ignore",
            path: "${{ runner.temp }}/e2e-cache"
        }
    }
];
