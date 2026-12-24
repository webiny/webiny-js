import type { NormalJob } from "github-actions-wac";
import { createConfigureTestProjectSteps } from "../steps/index.js";
import { BUG_REPORTER_ENV } from "../steps/index.js";
import { createJob } from "../jobs/index.js";
import { ACTION } from "../utils/index.js";
import { VALKEY_SERVICE } from "../utils/index.js";
import { VALKEY_TEST_URL } from "../utils/index.js";
import {
    DIR_STANDALONE_PROJECT,
    PATH_STANDALONE_PROJECT,
    STANDALONE_ADMIN_PORT,
    STANDALONE_ADMIN_URL,
    STANDALONE_API_PORT,
    STANDALONE_API_URL,
    STANDALONE_BUILD_DIR
} from "./constants.js";
import { createStatusRowUpdateSteps } from "./statusComment.js";
import { createReportStatusJob } from "./reportStatus.js";
import type { PrFeature } from "./prFeature.js";
import { AI_E2E_LICENSE_ENV } from "./aiE2e.js";
import { createAiE2eSteps } from "./aiE2e.js";
import { createInstallationTestSteps } from "./installationTest.js";
import { createUnlicensedE2eSteps } from "./unlicensedE2e.js";
import { createPublishToVerdaccioSteps, createRestoreVerdaccioSteps } from "./verdaccio.js";

// The storage backends the standalone hosting type supports. Mirrors `StorageOps` in
// create-webiny-project's standalone project setup.
export type StandaloneStorageOps = "sqlite" | "postgres";

const STORAGE_DISPLAY_NAME: Record<StandaloneStorageOps, string> = {
    sqlite: "SQLite",
    postgres: "Postgres"
};

/*
 * The label used both for the job name and for this variant's row in the PR status comment. The
 * job seds on exactly this string, so deriving both from one place keeps them from drifting.
 * A WCP variant is a project connected to WCP, with the full license.
 */
export const standaloneVariantLabel = ({
    storageOps,
    wcp,
    apiProcesses = 1
}: Pick<StandaloneVariant, "storageOps" | "wcp" | "apiProcesses">) => {
    const details = [STORAGE_DISPLAY_NAME[storageOps]];
    if (apiProcesses > 1) {
        details.push(`${apiProcesses} API processes`);
    }
    if (wcp) {
        details.push("WCP");
    }
    return `Standalone (${details.join(", ")})`;
};

// A variant's id in job keys and artifact names, e.g. `postgres`, `postgres-wcp-2-processes`.
export const standaloneVariantId = (
    storageOps: StandaloneStorageOps,
    { wcp = false, apiProcesses = 1 }: { wcp?: boolean; apiProcesses?: number } = {}
) => {
    let id: string = storageOps;
    if (wcp) {
        id = `${id}-wcp`;
    }
    if (apiProcesses > 1) {
        id = `${id}-${apiProcesses}-processes`;
    }
    return id;
};

/*
 * A standalone project runs on the runner, so there is no Admin URL anyone outside the job could
 * open - hence "-" in that column, unlike the AWS rows.
 */
export const standaloneVariantCommentRow = (variant: StandaloneVariant) =>
    `| ${standaloneVariantLabel(variant)} | 🔄 Running... | - |`;

// Matches the defaults in the standalone/postgres template's .env.example, so the scaffolded project
// connects to the service container without any extra configuration.
const PG = {
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: "postgres",
    database: "webiny"
};

// The two folders a standalone build produces that the running project needs. Both run on their
// own: the documented Docker setup copies exactly these out of the project and nothing else.
const API_BUILD_DIR = `${STANDALONE_BUILD_DIR}/api/graphql/build`;
const ADMIN_BUILD_DIR = `${STANDALONE_BUILD_DIR}/admin/build`;

// Standalone hosting-type E2E.
//
// Structurally different from the AWS jobs in one way that matters: a standalone project is not
// deployed anywhere, it runs ON THE RUNNER. The API process and the Admin static server only exist
// for the lifetime of the job that starts them, so start / test have to live in the same job -
// there is no deployed URL to hand to a separate test job. The BUILD can move: the WCP variants
// build once and hand the build folders to several test jobs (see createWcpStandaloneJobs).
//
// Consequences: no `awsAuth`, no Pulumi backend, and it runs on a
// GitHub-hosted runner. That makes it far cheaper than the DDB / DDB+OS jobs.
interface StandaloneProjectParams {
    // Where the webiny-js checkout lives: the PR's base branch expression for `/e2e`, a literal
    // directory for `push`.
    workingDirectory: string;
    // Build with a WCP license and run with it. The regular variants stay unlicensed.
    wcp?: boolean;
    // Configure the bug reporter only when this expression holds. Unset, it always is.
    bugReporterIf?: string;
    // Add the E2E API route only when this expression holds. Unset, it always is added.
    apiRouteIf?: string;
}

/*
 * Postgres runs as a service container; SQLite needs nothing (the template writes a file). Several
 * API processes also need Valkey, which carries websocket messages between them.
 */
const createServices = (
    storageOps: StandaloneStorageOps,
    apiProcesses = 1
): NormalJob["services"] => {
    const services: NonNullable<NormalJob["services"]> = {};
    if (storageOps === "postgres") {
        services.postgres = {
            image: "postgres:17",
            env: {
                POSTGRES_USER: PG.user,
                POSTGRES_PASSWORD: PG.password,
                POSTGRES_DB: PG.database
            },
            ports: [`${PG.port}:${PG.port}`],
            /*
             * Without a health check the job can reach `webiny build` before Postgres accepts
             * connections.
             */
            options:
                "--health-cmd pg_isready --health-interval 10s --health-timeout 5s --health-retries 5"
        };
    }
    if (apiProcesses > 1) {
        Object.assign(services, VALKEY_SERVICE);
    }
    if (Object.keys(services).length === 0) {
        return undefined;
    }
    return services;
};

/*
 * With several API processes, each listens on a port of its own and nginx listens on
 * STANDALONE_API_PORT in front of them, so the Admin's baked API URL and every test stay as they are.
 */
const apiProcessPort = (index: number) => STANDALONE_API_PORT + 10 + index;

/*
 * nginx in front of the API processes. Round robin, so consecutive requests and websocket connections
 * land on different processes. The upgrade headers let websockets through, and `$http_host` passes the
 * Host header on exactly as the browser sent it, port included. `client_max_body_size 0`
 * lifts nginx's 1 MB default, which uploads would hit. The 60-second `proxy_read_timeout` default is
 * left as it is on purpose: it is what real deployments run with, and the API's 30-second websocket
 * ping has to keep idle sockets under it.
 */
const createNginxConfig = (apiProcesses: number) => {
    const upstreams = Array.from({ length: apiProcesses }, (_, index) => {
        const port = apiProcessPort(index);
        return `        server 127.0.0.1:${port};`;
    });
    return [
        "worker_processes 1;",
        "pid /tmp/webiny-nginx.pid;",
        "error_log /tmp/webiny-nginx-error.log;",
        "events {}",
        "http {",
        "    access_log /tmp/webiny-nginx-access.log;",
        "    client_max_body_size 0;",
        "    map $http_upgrade $connection_upgrade {",
        "        default upgrade;",
        "        '' close;",
        "    }",
        "    upstream webiny_api {",
        ...upstreams,
        "    }",
        "    server {",
        `        listen ${STANDALONE_API_PORT};`,
        "        location / {",
        "            proxy_pass http://webiny_api;",
        "            proxy_http_version 1.1;",
        "            proxy_set_header Upgrade $http_upgrade;",
        "            proxy_set_header Connection $connection_upgrade;",
        "            proxy_set_header Host $http_host;",
        "            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;",
        "            proxy_request_buffering off;",
        "            proxy_buffering off;",
        "        }",
        "    }",
        "}"
    ].join("\n");
};

/**
 * Scaffolds a standalone project from the packages in Verdaccio and builds its API and Admin.
 * Verdaccio has to be running with the packages already published.
 */
const createBuildStandaloneProjectSteps = (
    storageOps: StandaloneStorageOps,
    { workingDirectory, wcp, bugReporterIf, apiRouteIf }: StandaloneProjectParams
): NonNullable<NormalJob["steps"]> => [
    {
        name: "Disable Webiny telemetry",
        run: 'mkdir ~/.webiny && echo \'{ "id": "ci", "telemetry": false }\' > ~/.webiny/config\n'
    },
    {
        name: "Create a new standalone Webiny project",
        run: `npx create-webiny-project@local-npm ${DIR_STANDALONE_PROJECT} --tag local-npm --no-interactive --hosting-type standalone --assign-to-yarnrc '{"npmRegistryServer":"http://localhost:4873","unsafeHttpWhitelist":["localhost"]}' --template-options '{"storageOps":"${storageOps}"}'`
    },
    ...createConfigureTestProjectSteps({
        workingDirectory,
        projectPath: PATH_STANDALONE_PROJECT,
        bugReporterIf,
        apiRouteIf
    }),
    {
        name: "Print CLI version",
        "working-directory": DIR_STANDALONE_PROJECT,
        run: "yarn webiny --version"
    },
    {
        /*
         * The Admin bundle bakes its API URL at build time, so it has to be set here and
         * match where the API is actually started below.
         */
        name: "Build API and Admin",
        "working-directory": DIR_STANDALONE_PROJECT,
        /*
         * Only what the build actually bakes in: the hosting type, and the Admin's API URL.
         * Without WEBINY_ADMIN_API_URL the Admin calls `/api` on its own origin, which only
         * works behind the proxy of `webiny serve` or `webiny watch`. Here the Admin is a
         * static server on its own port, so it needs the API's full URL. The API's own
         * WEBINY_API_URL is not baked into anything; the API reads it when it starts (see
         * the runtime env on "Start API"). Database configuration is NOT needed here either -
         * `<Infra.Core.Sqlite>` / `<Infra.Core.Postgres>` in webiny.config.tsx already bake their
         * own values, and the standalone handler we run below ignores those anyway.
         */
        env: {
            WEBINY_HOSTING_TYPE: "standalone",
            WEBINY_ADMIN_API_URL: STANDALONE_API_URL,
            /*
             * `<Project.BugReporter>` reads these while the API bundle is built, so they
             * belong on this step rather than at runtime on "Start API".
             */
            ...BUG_REPORTER_ENV,
            ...(wcp ? AI_E2E_LICENSE_ENV : {})
        },
        run: "yarn webiny build api && yarn webiny build admin"
    }
];

/*
 * Starts several API processes at once, as a deployment starts its replicas, each on its own port
 * with the same env, then nginx in front of them on STANDALONE_API_PORT. nginx comes with GitHub's
 * Ubuntu runners; it is installed when it is missing.
 */
const createStartApiProcessesSteps = (
    apiProcesses: number,
    apiEnv: Record<string, string>,
    prepareFolders: string[]
): NonNullable<NormalJob["steps"]> => {
    const startEach = Array.from({ length: apiProcesses }, (_, index) => {
        const port = apiProcessPort(index);
        const log = `/tmp/webiny-api-${index + 1}.log`;
        return `PORT=${port} nohup node start.mjs > ${log} 2>&1 &`;
    });
    return [
        {
            name: `Start ${apiProcesses} API processes`,
            env: apiEnv,
            run: [
                ...prepareFolders,
                ...startEach,
                `echo "${apiProcesses} API processes starting"`
            ].join("\n")
        },
        {
            name: "Start nginx in front of the API processes",
            run: [
                "set -euo pipefail",
                "command -v nginx > /dev/null || (sudo apt-get update && sudo apt-get install -y nginx)",
                "cat > /tmp/webiny-nginx.conf <<'NGINX'",
                createNginxConfig(apiProcesses),
                "NGINX",
                "sudo nginx -t -c /tmp/webiny-nginx.conf",
                "sudo nginx -c /tmp/webiny-nginx.conf",
                `echo "nginx listening on port ${STANDALONE_API_PORT}"`
            ].join("\n")
        }
    ];
};

/**
 * Starts the built API and Admin in the background and waits until both answer. They live for the
 * rest of the job.
 */
const createStartStandaloneProjectSteps = (
    storageOps: StandaloneStorageOps,
    { wcp, apiProcesses = 1 }: Pick<StandaloneProjectParams, "wcp"> & { apiProcesses?: number }
): NonNullable<NormalJob["steps"]> => {
    // Supplied to the API process, so it talks to the right database.
    //
    // Why this is needed even though webiny.config.tsx already configures the database:
    // `<Infra.Core.Sqlite>` renders an `EnvVar` that is BAKED for the api runtime, and
    // `runApiServer` (what `yarn webiny watch` uses) hands that baked env to the API process.
    // Running the standalone handler directly - `node start.mjs`, which is what the documented
    // Docker setup does too - bypasses that entirely, so the process sees none of it and exits
    // immediately:
    //
    //   Error: WEBINY_SQL_FILENAME is not set. Configure the database via
    //   <Infra.Core.Sqlite filename="..." /> in webiny.config.
    //
    // Absolute paths, because the API is started from inside its build folder rather than from the
    // project root.
    const storageEnv: Record<string, string> =
        storageOps === "postgres"
            ? {
                  WEBINY_PG_HOST: PG.host,
                  WEBINY_PG_PORT: `${PG.port}`,
                  WEBINY_PG_USER: PG.user,
                  WEBINY_PG_PASSWORD: PG.password,
                  WEBINY_PG_DATABASE: PG.database
              }
            : {
                  WEBINY_SQL_FILENAME: `\${{ github.workspace }}/${DIR_STANDALONE_PROJECT}/.webiny/server.sqlite`
              };

    const apiEnv: Record<string, string> = {
        ...storageEnv,
        // The API reads these when it starts and refuses to boot without the required ones.
        WEBINY_API_URL: STANDALONE_API_URL,
        WEBINY_ADMIN_URL: STANDALONE_ADMIN_URL,
        /*
         * Uploaded files land on disk rather than in a bucket. Also absolute. Several API
         * processes share this one folder, as they would share a volume.
         */
        WEBINY_LOCAL_STORAGE_PATH: `\${{ github.workspace }}/${DIR_STANDALONE_PROJECT}/.webiny/storage`,
        WEBINY_UPLOAD_SECRET: "e2e-upload-secret",
        WEBINY_SELF_HOSTED_AUTH_SECRET: "e2e-signing-secret",
        WEBINY_ENCRYPTION_PASSPHRASE: "e2e-encryption-passphrase",
        WEBINY_HASHING_PEPPER: "e2e-hashing-pepper"
    };
    if (wcp) {
        Object.assign(apiEnv, AI_E2E_LICENSE_ENV);
    }
    if (apiProcesses > 1) {
        // Carries websocket messages between the processes.
        apiEnv["WEBINY_REDIS_URL"] = VALKEY_TEST_URL;
    }

    const prepareFolders = [
        /*
         * SQLite will not create missing parent directories for its file, and the
         * local file storage folder does not exist until something writes to it.
         */
        'mkdir -p "$(dirname "${WEBINY_SQL_FILENAME:-/tmp/unused}")"',
        'mkdir -p "${WEBINY_LOCAL_STORAGE_PATH:-/tmp/unused}"',
        `cd ${API_BUILD_DIR}`
    ];

    /*
     * Backgrounded so the job can continue. Logs go to a file so the failure handler
     * (printServerLogsStep) can surface them.
     */
    let startApi: NonNullable<NormalJob["steps"]> = [
        {
            name: "Start API",
            env: { PORT: `${STANDALONE_API_PORT}`, ...apiEnv },
            run: [
                ...prepareFolders,
                "nohup node start.mjs > /tmp/webiny-api.log 2>&1 &",
                `echo "API starting on port ${STANDALONE_API_PORT}"`
            ].join("\n")
        }
    ];
    let processPorts: number[] = [];
    if (apiProcesses > 1) {
        startApi = createStartApiProcessesSteps(apiProcesses, apiEnv, prepareFolders);
        processPorts = Array.from({ length: apiProcesses }, (_, index) => apiProcessPort(index));
    }

    return [
        ...startApi,
        {
            // `serve -s` gives the SPA fallback the Admin app needs (a hard refresh on a
            // client-side route must not 404) - the same thing the Admin image's nginx config
            // does in a standalone project's Docker setup. `serve` is not published to Verdaccio; where Verdaccio
            // is the registry, .verdaccio.yaml proxies `**` to the npmjs uplink.
            name: "Serve Admin",
            run: [
                `nohup npx --yes serve -s ${ADMIN_BUILD_DIR} -l ${STANDALONE_ADMIN_PORT} > /tmp/webiny-admin.log 2>&1 &`,
                `echo "Admin starting on port ${STANDALONE_ADMIN_PORT}"`
            ].join("\n")
        },
        {
            name: "Wait for API and Admin",
            run: [
                "set -euo pipefail",
                "",
                "wait_for_port() {",
                "  for _ in $(seq 1 90); do",
                '    if (echo > /dev/tcp/127.0.0.1/"$1") >/dev/null 2>&1; then',
                '      echo "port $1 is accepting connections"',
                "      return 0",
                "    fi",
                "    sleep 2",
                "  done",
                '  echo "::error::Timed out waiting for port $1."',
                "  return 1",
                "}",
                "",
                ...processPorts.map(port => `wait_for_port ${port}`),
                `wait_for_port ${STANDALONE_API_PORT}`,
                `wait_for_port ${STANDALONE_ADMIN_PORT}`,
                "",
                "# A listening socket is not the same as a working GraphQL endpoint.",
                `curl -fsS -X POST ${STANDALONE_API_URL}/graphql -H 'content-type: application/json' \\`,
                `  -d '{"query":"{__typename}"}' > /dev/null`,
                'echo "GraphQL API responded."'
            ].join("\n")
        }
    ];
};

// One API log, or one per API process plus nginx's error log when there are several.
const printServerLogsStep = {
    name: "Print server logs",
    if: "failure()",
    run: [
        "for log in /tmp/webiny-api*.log /tmp/webiny-nginx-error.log; do",
        '  [ -f "$log" ] || continue',
        '  echo "::group::$log"; cat "$log"; echo "::endgroup::"',
        "done",
        'echo "::group::Admin log"; cat /tmp/webiny-admin.log || true; echo "::endgroup::"'
    ].join("\n")
};

interface StandaloneProjectPartsParams {
    workingDirectory: string;
    // When set, the variant reports its result into the PR status comment under this label. `push`
    // has no PR to report into, so it omits this.
    statusLabel?: string;
    // `publish`: the job has built packages and publishes them to Verdaccio itself (`push`).
    // `restore`: the `publish` job already did, and this job starts Verdaccio on its storage (`/e2e`).
    verdaccio: "publish" | "restore";
    // See createInstallationTestSteps.
    savePlaywrightCache?: boolean;
    /*
     * Build and run with a WCP license, and run the whole `e2e/` suite instead of the unlicensed
     * tests.
     */
    wcp?: boolean;
    /*
     * With `wcp`: record replay steps and upload them under this artifact name (see
     * createAiE2eSteps).
     */
    recordCacheArtifactName?: string;
}

// Runs after the installation test: the whole suite when licensed, else the unlicensed tests.
const createProjectTestSteps = (
    storageOps: StandaloneStorageOps,
    {
        workingDirectory,
        wcp,
        recordCacheArtifactName
    }: Pick<StandaloneProjectPartsParams, "workingDirectory" | "wcp" | "recordCacheArtifactName">
) => {
    if (wcp) {
        return createAiE2eSteps({
            workingDirectory,
            artifactName: `ai-e2e-results-standalone-${storageOps}-wcp`,
            shard: "1/1",
            recordCacheArtifactName
        });
    }

    return createUnlicensedE2eSteps({
        workingDirectory,
        adminUrl: STANDALONE_ADMIN_URL,
        apiUrl: STANDALONE_API_URL,
        artifactName: `e2e-test-results-standalone-${storageOps}`
    });
};

/**
 * The standalone project lifecycle in one job, shared by the `push` and the scheduled replay
 * recording workflows: Verdaccio, scaffold, build, start, wait for readiness, run the tests, dump
 * logs on failure.
 *
 * The wrapping job supplies what differs between the two - how the repository is checked out, and
 * whether it builds the packages.
 */
export const createStandaloneProjectParts = (
    storageOps: StandaloneStorageOps,
    {
        workingDirectory,
        statusLabel,
        verdaccio,
        savePlaywrightCache,
        wcp,
        recordCacheArtifactName
    }: StandaloneProjectPartsParams
) => ({
    services: createServices(storageOps),
    steps: [
        ...(verdaccio === "publish"
            ? createPublishToVerdaccioSteps({ workingDirectory })
            : createRestoreVerdaccioSteps({ workingDirectory })),
        ...createBuildStandaloneProjectSteps(storageOps, { workingDirectory, wcp }),
        ...createStartStandaloneProjectSteps(storageOps, { wcp }),
        ...createInstallationTestSteps({
            workingDirectory,
            adminUrl: STANDALONE_ADMIN_URL,
            artifactName: `e2e-results-standalone-${storageOps}${wcp ? "-wcp" : ""}`,
            savePlaywrightCache
        }),
        ...createProjectTestSteps(storageOps, { workingDirectory, wcp, recordCacheArtifactName }),
        ...(statusLabel ? createStatusRowUpdateSteps({ label: statusLabel }) : []),
        printServerLogsStep
    ]
});

export interface StandaloneVariant {
    storageOps: StandaloneStorageOps;
    /*
     * Build with a WCP license and run the whole `e2e/` suite. Without it the project is
     * unlicensed and runs the tests that need neither a license nor a model.
     */
    wcp: boolean;
    // How many test jobs split the variant's tests between them (`e2e run --shard i/N`).
    shards: number;
    /*
     * How many API processes run behind nginx. 1 when omitted. More than one checks that the API
     * works when requests, uploads and websockets land on different processes.
     */
    apiProcesses?: number;
}

type JobStep = NonNullable<NormalJob["steps"]>[number];

// What differs between the workflows that run a standalone variant as build, shards and report.
export interface StandaloneVariantJobsContext {
    // Where webiny-js is checked out.
    workingDirectory: string;
    // Prefix of the variant's job keys, e.g. `e2e-standalone` gives `e2e-standalone-sqlite-build`.
    jobKeyPrefix: string;
    // Jobs the build job waits for. One of them must have published the packages to Verdaccio and
    // uploaded its storage (createUploadVerdaccioStorageSteps).
    buildNeeds: [string, ...string[]];
    // Jobs the shard jobs wait for, besides the variant's build job.
    testsNeeds: string[];
    /*
     * Steps that put the code under test in `workingDirectory` and restore the yarn cache, run at
     * the start of the build and shard jobs. `/e2e` checks out the PR head here; `push` has the
     * pushed commit checked out already.
     */
    setupSteps: readonly [JobStep, ...JobStep[]];
    // Add a job that writes the shards' result into the PR status comment. `push` has no PR.
    report: boolean;
    // See createInstallationTestSteps.
    savePlaywrightCache?: boolean;
    /*
     * The feature the variant needs from the PR's code. The build runs only when the PR has it, so
     * the shards are skipped with it otherwise, and the report job writes "Not supported" into the
     * variant's row instead of a failure. Unset, the variant always runs.
     */
    feature?: PrFeature;
    // Configure the bug reporter only when the PR's code has it. Unset, it always is configured.
    bugReporter?: PrFeature;
    /*
     * Add the E2E API route only when the PR's code builds `<Api.Route>` on standalone. Unset, it
     * always is added.
     */
    apiRoute?: PrFeature;
    /*
     * Expression for the area tags the shards run (`/e2e <area>`); empty runs every test. See
     * createUnlicensedE2eSteps and createAiE2eSteps. Unset on `push`.
     */
    tags?: string;
}

/**
 * The jobs for one standalone variant, the same in `/e2e` and `push`:
 * - build: scaffolds and builds the project once from the packages in Verdaccio, and uploads the
 *   API and Admin build folders.
 * - tests: one job per shard. Each starts its own API and Admin from those folders, on its own empty
 *   database, runs the installation test to create the admin user, then its slice of the suite.
 * - report status (`/e2e` only): writes the shards' combined result into the status comment
 *   (createReportStatusJob).
 *
 * A WCP variant is a set of jobs of its own rather than a license on the regular ones, so both
 * workflows cover a licensed and an unlicensed project.
 */
export const createStandaloneVariantJobs = (
    { storageOps, wcp, shards, apiProcesses = 1 }: StandaloneVariant,
    {
        workingDirectory,
        jobKeyPrefix,
        buildNeeds,
        testsNeeds,
        setupSteps,
        report,
        savePlaywrightCache,
        feature,
        bugReporter,
        apiRoute,
        tags
    }: StandaloneVariantJobsContext
) => {
    const label = standaloneVariantLabel({ storageOps, wcp, apiProcesses });
    const id = standaloneVariantId(storageOps, { wcp, apiProcesses });
    // The build needs only the database; Valkey is for the running processes.
    const buildServices = createServices(storageOps);
    const services = createServices(storageOps, apiProcesses);
    const jobKeys = {
        build: `${jobKeyPrefix}-${id}-build`,
        tests: `${jobKeyPrefix}-${id}`,
        report: `${jobKeyPrefix}-${id}-report`
    };
    // Dependencies only: the e2e runner and Verdaccio are all these jobs need from the checkout.
    const installSteps = [
        {
            name: "Install dependencies",
            "working-directory": workingDirectory,
            run: "yarn --immutable"
        }
    ];
    const buildArchive = `standalone-build-${id}.tzst`;
    const buildArtifactName = `standalone-build-${id}`;
    const shard = `\${{ matrix.shard }}/${shards}`;
    // The jobs whose outputs the build's `if` reads have to be among its `needs`.
    const buildJobNeeds: [string, ...string[]] = [...buildNeeds];
    if (feature && !buildJobNeeds.includes(feature.needs)) {
        buildJobNeeds.push(feature.needs);
    }
    if (bugReporter && !buildJobNeeds.includes(bugReporter.needs)) {
        buildJobNeeds.push(bugReporter.needs);
    }
    if (apiRoute && !buildJobNeeds.includes(apiRoute.needs)) {
        buildJobNeeds.push(apiRoute.needs);
    }

    const buildJob = createJob({
        needs: buildJobNeeds,
        name: `E2E - ${label} - Build`,
        checkout: { path: workingDirectory },
        services: buildServices,
        steps: [
            ...setupSteps,
            ...installSteps,
            ...createRestoreVerdaccioSteps({ workingDirectory }),
            ...createBuildStandaloneProjectSteps(storageOps, {
                workingDirectory,
                wcp,
                bugReporterIf: bugReporter?.has,
                apiRouteIf: apiRoute?.has
            }),
            {
                name: "Compress API and Admin builds",
                run: `tar -cf ${buildArchive} --use-compress-program=zstdmt ${API_BUILD_DIR} ${ADMIN_BUILD_DIR}`
            },
            {
                name: "Upload API and Admin builds",
                uses: ACTION.uploadArtifact,
                with: {
                    name: buildArtifactName,
                    path: buildArchive,
                    "retention-days": 1,
                    "compression-level": 0,
                    "if-no-files-found": "error",
                    overwrite: true
                }
            }
        ]
    });

    if (feature) {
        buildJob.if = feature.has;
    }

    const testsJob = createJob({
        needs: [jobKeys.build, ...testsNeeds],
        name: `E2E - ${label} / shard \${{ matrix.shard }}`,
        strategy: {
            // Every shard reports, so one failure doesn't hide the others.
            "fail-fast": false,
            matrix: { shard: Array.from({ length: shards }, (_, i) => i + 1) }
        },
        checkout: { path: workingDirectory },
        ...(services ? { services } : {}),
        steps: [
            ...setupSteps,
            ...installSteps,
            {
                name: "Download API and Admin builds",
                uses: ACTION.downloadArtifact,
                with: { name: buildArtifactName }
            },
            {
                name: "Extract API and Admin builds",
                run: `tar -xf ${buildArchive} --use-compress-program=zstdmt`
            },
            ...createStartStandaloneProjectSteps(storageOps, { wcp, apiProcesses }),
            ...createInstallationTestSteps({
                workingDirectory,
                adminUrl: STANDALONE_ADMIN_URL,
                artifactName: `e2e-results-standalone-${id}-shard-\${{ matrix.shard }}`,
                savePlaywrightCache
            }),
            ...(wcp
                ? createAiE2eSteps({
                      workingDirectory,
                      artifactName: `ai-e2e-results-standalone-${id}-shard-\${{ matrix.shard }}`,
                      shard,
                      tags
                  })
                : createUnlicensedE2eSteps({
                      workingDirectory,
                      adminUrl: STANDALONE_ADMIN_URL,
                      apiUrl: STANDALONE_API_URL,
                      artifactName: `e2e-test-results-standalone-${id}-shard-\${{ matrix.shard }}`,
                      shard,
                      tags
                  })),
            printServerLogsStep
        ]
    });

    const jobs: Record<string, NormalJob> = {
        [jobKeys.build]: buildJob,
        [jobKeys.tests]: testsJob
    };
    if (report) {
        jobs[jobKeys.report] = createReportStatusJob({
            label,
            buildJobKey: jobKeys.build,
            testsJobKey: jobKeys.tests,
            feature
        });
    }
    return jobs;
};
