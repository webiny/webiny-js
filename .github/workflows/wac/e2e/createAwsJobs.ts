import type { NormalJob } from "github-actions-wac";
import { createConfigureTestProjectSteps } from "../steps/index.js";
import { createDeployWebinySteps } from "../steps/index.js";
import { BUG_REPORTER_ENV } from "../steps/index.js";
import { ACTION } from "../utils/index.js";
import { AWS_REGION } from "../utils/index.js";
import { createJob } from "../jobs/index.js";
import { DIR_TEST_PROJECT } from "./constants.js";
import { PATH_TEST_PROJECT } from "./constants.js";
import { createReportStatusJob } from "./reportStatus.js";
import { createStatusRowStep } from "./statusRowStep.js";
import { createInstallationTestSteps } from "./installationTest.js";
import { createPlaywrightSetupSteps } from "./installationTest.js";
import { createUnlicensedE2eSteps } from "./unlicensedE2e.js";
import { createRestoreVerdaccioSteps } from "./verdaccio.js";
import type { PrFeature } from "./prFeature.js";

export interface AwsVariant {
    // The project's storage setup, as create-webiny-project takes it.
    dbSetup: "ddb" | "ddb-os";
    // How many test jobs split the variant's tests between them (`e2e run --shard i/N`).
    shards: number;
}

type JobStep = NonNullable<NormalJob["steps"]>[number];

// What differs between the workflows that run an AWS variant as deploy, shards and report.
export interface AwsVariantJobsContext {
    // Where webiny-js is checked out.
    workingDirectory: string;
    // Prefix of the variant's job keys, e.g. `e2e-aws` gives `e2e-aws-ddb-deploy`.
    jobKeyPrefix: string;
    // Jobs the deploy job waits for. One of them must have published the packages to Verdaccio and
    // uploaded its storage (createUploadVerdaccioStorageSteps).
    deployNeeds: [string, ...string[]];
    // Jobs the shard jobs wait for, besides the variant's deploy job.
    testsNeeds: string[];
    /*
     * Steps that put the code under test in `workingDirectory` and restore the yarn cache, run at
     * the start of the deploy and shard jobs. `/e2e` checks out the PR head here; `push` has the
     * pushed commit checked out already.
     */
    setupSteps: readonly [JobStep, ...JobStep[]];
    /*
     * Write the Admin URL and the shards' result into the PR status comment: a step in the deploy
     * job and a report job. `push` has no PR.
     */
    report: boolean;
    // See createInstallationTestSteps.
    savePlaywrightCache?: boolean;
    /*
     * Configure the bug reporter and add the bug-report-ai extension only when the PR's code has
     * the bug reporter. Unset, both always run.
     */
    bugReporter?: PrFeature;
    // Add the E2E API route only when the PR's code has it. Unset, it always is added.
    apiRoute?: PrFeature;
    /*
     * Expression for the area tags the shards run (`/e2e <area>`); empty runs every test. See
     * createUnlicensedE2eSteps. Unset on `push`.
     */
    tags?: string;
}

// AWS-deployed E2E. One variant per storage setup, three jobs each (two on `push`), the same shape
// as the standalone variants (createStandaloneVariantJobs):
// - deploy: scaffolds a project, deploys it with Pulumi, and runs the installation test against it.
//   The installation test runs here rather than in the shards because every shard tests the same
//   deployment, so it can be installed only once. It also creates the admin user the shards sign
//   in with.
// - tests: one job per shard, against the deployed Admin app's URL. All shards share the one
//   deployment and its database, so tests must not depend on each other's data.
// - report status (`/e2e` only): writes the shards' combined result and the Admin URL into the status comment.
//
// Pulumi keeps its state in the project's local `.pulumi` folder, which goes away with the runner.
// Nothing needs it afterwards: the nightly `aws-nuke.yml` workflow in webiny/webiny-js-ci-infrastructure
// removes the deployed resources with aws-nuke rather than `webiny destroy`.
export const createAwsJobs = (
    { dbSetup, shards }: AwsVariant,
    {
        workingDirectory,
        jobKeyPrefix,
        deployNeeds,
        testsNeeds,
        setupSteps,
        report,
        savePlaywrightCache,
        bugReporter,
        apiRoute,
        tags
    }: AwsVariantJobsContext
) => {
    const jobKeys = {
        deploy: `${jobKeyPrefix}-${dbSetup}-deploy`,
        tests: `${jobKeyPrefix}-${dbSetup}`,
        report: `${jobKeyPrefix}-${dbSetup}-report`
    };
    // Dependencies only: the e2e runner and Verdaccio are all these jobs need from the checkout.
    const installSteps = [
        {
            name: "Install dependencies",
            "working-directory": workingDirectory,
            run: "yarn --immutable"
        }
    ];

    const dbDisplayName = dbSetup === "ddb-os" ? "DDB+OS" : "DDB";
    const adminUrl = `\${{ needs.${jobKeys.deploy}.outputs.admin-url }}`;
    const apiUrl = `\${{ needs.${jobKeys.deploy}.outputs.api-url }}`;

    const env: Record<string, string> = {
        PULUMI_CONFIG_PASSPHRASE: "${{ secrets.PULUMI_CONFIG_PASSPHRASE }}",
        PULUMI_SECRETS_PROVIDER: "${{ secrets.PULUMI_SECRETS_PROVIDER }}",
        WEBINY_INFRA_API_MAX_BUNDLE_SIZE: "${{ vars.WEBINY_INFRA_API_MAX_BUNDLE_SIZE }}",
        /*
         * Read by `<Project.BugReporter>` while `webiny deploy api` builds, so it has to be on the
         * job that deploys, not only on the step that edits the config.
         */
        ...BUG_REPORTER_ENV
    };

    if (dbSetup === "ddb-os") {
        env["AWS_OPENSEARCH_DOMAIN_NAME"] = "${{ secrets.OPENSEARCH_DOMAIN_NAME }}";
        env["OPENSEARCH_ENDPOINT"] = "${{ secrets.OPENSEARCH_ENDPOINT }}";
        env["OPENSEARCH_USERNAME"] = "${{ secrets.OPENSEARCH_USERNAME }}";
        env["OPENSEARCH_PASSWORD"] = "${{ secrets.OPENSEARCH_PASSWORD }}";
        env["OPENSEARCH_INDEX_PREFIX"] = "${{ github.run_id }}_";
    }

    const enableBugReportAiStep: JobStep = {
        /*
         * Pulled from S3 like any other published extension, so this covers the install
         * path a customer takes as well as the extension itself. Drafting falls back to
         * the reporter's own words here, since no AI provider is configured: provider keys
         * are encrypted runtime settings, not build params, so CI has no way to set one.
         */
        name: "Enable extension bug-report-ai",
        "working-directory": DIR_TEST_PROJECT,
        run: "yarn webiny extension bug-report-ai"
    };
    if (bugReporter) {
        enableBugReportAiStep.if = bugReporter.has;
    }

    // The jobs whose outputs the steps' `if` reads have to be among the deploy job's `needs`.
    const deployJobNeeds: [string, ...string[]] = [...deployNeeds];
    if (bugReporter && !deployJobNeeds.includes(bugReporter.needs)) {
        deployJobNeeds.push(bugReporter.needs);
    }
    if (apiRoute && !deployJobNeeds.includes(apiRoute.needs)) {
        deployJobNeeds.push(apiRoute.needs);
    }

    // Writes the admin URL into the status comment.
    const statusRowSteps: JobStep[] = [];
    const deployPermissions: Record<string, string> = {};
    if (report) {
        deployPermissions["pull-requests"] = "write";
        statusRowSteps.push(
            createStatusRowStep(
                {
                    label: dbDisplayName,
                    urlExpression: "$ADMIN_URL",
                    env: { ADMIN_URL: `\${{ steps.admin-url.outputs.admin-url }}` }
                },
                {
                    name: "Update PR comment with admin URL",
                    condition: "success()",
                    status: "✅ Ready"
                }
            )
        );
    }

    // The job only needs the `next` environment's AWS and Pulumi secrets. Without
    // `deployment: false`, every run also creates a GitHub deployment, and those show up as
    // "deployed to next" entries in the timeline of every PR the job runs for. The environment's
    // branch policy still applies, but a custom deployment protection rule (a GitHub App) added
    // to `next` later would make these jobs fail, as GitHub rejects the two together. The cast is
    // there because github-actions-wac's `Environment` type predates the field.
    const deployEnvironment = { name: "next", deployment: false } as NormalJob["environment"];

    const deployJob: NormalJob = createJob({
        needs: deployJobNeeds,
        name: `E2E - ${dbDisplayName} - Deploy`,
        permissions: deployPermissions,
        outputs: {
            "admin-url": "${{ steps.admin-url.outputs.admin-url }}",
            "api-url": "${{ steps.api-url.outputs.api-url }}"
        },
        environment: deployEnvironment,
        env,
        awsAuth: true,
        checkout: { path: workingDirectory },
        steps: [
            ...setupSteps,
            ...installSteps,
            ...createRestoreVerdaccioSteps({ workingDirectory }),
            {
                name: "Disable Webiny telemetry",
                run: 'mkdir ~/.webiny && echo \'{ "id": "ci", "telemetry": false }\' > ~/.webiny/config\n'
            },
            {
                name: "Create a new Webiny project",
                run: `npx create-webiny-project@local-npm ${DIR_TEST_PROJECT} --tag local-npm --no-interactive --assign-to-yarnrc '{"npmRegistryServer":"http://localhost:4873","unsafeHttpWhitelist":["localhost"]}' --template-options '{"region":"${AWS_REGION}","storageOps":"${dbSetup}"}'
`
            },
            ...(dbSetup === "ddb-os"
                ? [
                      {
                          name: "Configure OpenSearch domain name and index prefix in webiny.config.tsx",
                          "working-directory": DIR_TEST_PROJECT,
                          run: `sed -i 's|<Infra.OpenSearch enabled={true} />|<Infra.OpenSearch enabled={true} domainName={process.env.AWS_OPENSEARCH_DOMAIN_NAME \\|\\| "webiny-e2e-os"} indexPrefix={process.env.OPENSEARCH_INDEX_PREFIX \\|\\| ""} endpoint={process.env.OPENSEARCH_ENDPOINT} username={process.env.OPENSEARCH_USERNAME} password={process.env.OPENSEARCH_PASSWORD} />|g' webiny.config.tsx`
                      }
                  ]
                : []),
            ...createConfigureTestProjectSteps({
                workingDirectory,
                projectPath: PATH_TEST_PROJECT,
                bugReporterIf: bugReporter?.has,
                apiRouteIf: apiRoute?.has
            }),
            {
                name: "Print CLI version",
                "working-directory": DIR_TEST_PROJECT,
                run: "yarn webiny --version"
            },
            {
                name: "Create project-files artifact",
                uses: ACTION.uploadArtifactV6,
                with: {
                    name: `project-files-${dbSetup}`,
                    "retention-days": 1,
                    "include-hidden-files": true,
                    path: [
                        `${DIR_TEST_PROJECT}/`,
                        `!${DIR_TEST_PROJECT}/node_modules/**/*`,
                        `!${DIR_TEST_PROJECT}/**/node_modules/**/*`,
                        `!${DIR_TEST_PROJECT}/.yarn/cache/**/*`
                    ].join("\n")
                }
            },
            {
                name: "Enable extension whitelabeling",
                "working-directory": DIR_TEST_PROJECT,
                run: "yarn webiny extension whitelabeling"
            },
            enableBugReportAiStep,
            {
                name: "API bundle size limit",
                run: 'echo "API bundle size limit: ${WEBINY_INFRA_API_MAX_BUNDLE_SIZE:-6291456} bytes"'
            },
            ...createDeployWebinySteps({ workingDirectory: DIR_TEST_PROJECT }),
            ...(dbSetup === "ddb-os"
                ? [
                      {
                          name: "Verify DDB+OS deployment",
                          "working-directory": DIR_TEST_PROJECT,
                          run: `OUTPUT=$(yarn webiny output core --env dev --json) && echo "$OUTPUT" && echo "$OUTPUT" | jq -e '.databaseSetup == "ddb+os"' || (echo "ERROR: Expected databaseSetup to be 'ddb+os' but got a different value" && exit 1)`
                      }
                  ]
                : []),
            {
                name: "Extract admin app URL",
                id: "admin-url",
                "working-directory": DIR_TEST_PROJECT,
                run: `echo "admin-url=$(yarn webiny output admin --env dev --json 2>/dev/null | jq -r '.appUrl // empty')" >> $GITHUB_OUTPUT`
            },
            {
                // The API's CloudFront URL, which e2e/tests/api/apiRoute.e2e.ts calls.
                name: "Extract API URL",
                id: "api-url",
                "working-directory": DIR_TEST_PROJECT,
                run: `echo "api-url=$(yarn webiny output api --env dev --json 2>/dev/null | jq -r '.apiUrl // empty')" >> $GITHUB_OUTPUT`
            },
            ...statusRowSteps,
            ...createInstallationTestSteps({
                workingDirectory,
                adminUrl: "${{ steps.admin-url.outputs.admin-url }}",
                artifactName: `e2e-results-${dbSetup}`,
                savePlaywrightCache
            })
        ]
    });

    const testsJob = createJob({
        needs: [jobKeys.deploy, ...testsNeeds],
        name: `E2E - ${dbDisplayName} / shard \${{ matrix.shard }}`,
        strategy: {
            // Every shard reports, so one failure doesn't hide the others.
            "fail-fast": false,
            matrix: { shard: Array.from({ length: shards }, (_, i) => i + 1) }
        },
        checkout: { path: workingDirectory },
        steps: [
            ...setupSteps,
            ...installSteps,
            ...createPlaywrightSetupSteps({ workingDirectory, savePlaywrightCache }),
            ...createUnlicensedE2eSteps({
                workingDirectory,
                adminUrl,
                apiUrl,
                artifactName: `e2e-test-results-${dbSetup}-shard-\${{ matrix.shard }}`,
                shard: `\${{ matrix.shard }}/${shards}`,
                tags
            })
        ]
    });

    const jobs: Record<string, NormalJob> = {
        [jobKeys.deploy]: deployJob,
        [jobKeys.tests]: testsJob
    };
    // The deploy job sets the row to "✅ Ready" with the URL as soon as the deploy succeeds, before
    // any test has run. This replaces it with the tests' result.
    if (report) {
        jobs[jobKeys.report] = createReportStatusJob({
            label: dbDisplayName,
            buildJobKey: jobKeys.deploy,
            testsJobKey: jobKeys.tests,
            urlExpression: "${ADMIN_URL:--}",
            env: { ADMIN_URL: adminUrl }
        });
    }
    return jobs;
};
