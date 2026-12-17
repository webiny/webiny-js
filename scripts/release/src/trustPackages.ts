import { execa } from "execa";

export const TRUST_REPOSITORY = "webiny/webiny-js";

// npm checks each publish's workflow file against the package's trust entries.
export const TRUSTED_WORKFLOWS = [
    "pullRequestsCommandAlpha.yml",
    "pullRequestsCommandBeta.yml",
    "v6_unstableRelease.yml"
];

// npm answers a trust entry that already exists with an error. A re-run should skip it.
const ALREADY_EXISTS = /already exists|E409|409 Conflict/i;
// Trust can only be added to a package after its first publish.
const NOT_FOUND = /E404|404 Not Found/i;
// npm recommends 2 seconds between calls to stay under its rate limit.
const DEFAULT_DELAY_MS = 2000;

export type TrustStatus = "created" | "exists" | "missing" | "failed";

export interface TrustResult {
    name: string;
    workflow: string;
    status: TrustStatus;
    error?: string;
}

interface TrustOptions {
    packages: string[];
    workflows?: string[];
    dryRun?: boolean;
    delayMs?: number;
    logger: {
        info(...args: any[]): void;
        success(...args: any[]): void;
        warning(...args: any[]): void;
        error(...args: any[]): void;
    };
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function trustPackages(opts: TrustOptions): Promise<TrustResult[]> {
    const {
        packages,
        workflows = TRUSTED_WORKFLOWS,
        dryRun = false,
        delayMs = DEFAULT_DELAY_MS,
        logger
    } = opts;
    const results: TrustResult[] = [];
    const missing = new Set<string>();

    let first = true;
    for (const name of packages) {
        for (const workflow of workflows) {
            // A package that is not on npm fails the same way for every workflow.
            if (missing.has(name)) {
                results.push({ name, workflow, status: "missing" });
                continue;
            }

            const args = [
                "trust",
                "github",
                name,
                "--repo",
                TRUST_REPOSITORY,
                "--file",
                workflow,
                "--allow-publish",
                "--yes"
            ];

            if (dryRun) {
                args.push("--dry-run");
            }

            if (!first && delayMs > 0) {
                await sleep(delayMs);
            }
            first = false;

            try {
                /*
                 * stdin is inherited so npm can ask for 2FA. Output is piped as well as shown,
                 * so the error text can be read below.
                 */
                await execa("npm", args, {
                    stdin: "inherit",
                    stdout: ["pipe", "inherit"],
                    stderr: ["pipe", "inherit"]
                });
                results.push({ name, workflow, status: "created" });
                logger.success("%s trusts %s", name, workflow);
            } catch (e: any) {
                const output = `${e.stderr ?? ""}\n${e.stdout ?? ""}`;

                if (ALREADY_EXISTS.test(output)) {
                    results.push({ name, workflow, status: "exists" });
                    logger.info("%s already trusts %s", name, workflow);
                } else if (NOT_FOUND.test(output)) {
                    missing.add(name);
                    results.push({ name, workflow, status: "missing" });
                    logger.warning("%s is not on npm yet, skipping it", name);
                } else {
                    results.push({ name, workflow, status: "failed", error: e.message });
                    logger.error("%s, %s: %s", name, workflow, e.message);
                }
            }
        }
    }

    return results;
}
