#!/usr/bin/env node
/*
 * Adds the npm trust entries that let the release workflows publish without a token. Run it
 * locally as an npm owner of the packages; npm asks for 2FA. Re-running skips existing entries.
 *
 *   yarn release:trust
 *   yarn release:trust --package @webiny/telemetry --dryRun
 */
import { execa } from "execa";
import semver from "semver";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { ConsoleLogger } from "./ConsoleLogger.js";
import { listPublicPackages } from "./listPublicPackages.js";
import { trustPackages } from "./trustPackages.js";
import type { TrustResult, TrustStatus } from "./trustPackages.js";

// The first npm version with the `npm trust` command.
const MIN_NPM_VERSION = "11.15.0";

interface TrustArgs {
    package?: string | string[];
    dryRun?: boolean;
    delay?: number;
}

async function runTrust() {
    const logger = new ConsoleLogger();
    const argv = hideBin(process.argv);
    const args = yargs(argv).version(false).parseSync() as TrustArgs;

    const { stdout } = await execa("npm", ["--version"]);
    const npmVersion = stdout.trim();
    if (semver.lt(npmVersion, MIN_NPM_VERSION)) {
        throw Error(
            `npm ${npmVersion} has no "npm trust" command. Install ${MIN_NPM_VERSION} or newer.`
        );
    }

    const allPackages = listPublicPackages().map(pkg => pkg.name);
    const requested = args.package ? [args.package].flat() : undefined;

    const unknown = requested?.filter(name => !allPackages.includes(name)) ?? [];
    if (unknown.length > 0) {
        const unknownList = unknown.join(", ");
        throw Error(`Not a public package in this repo: ${unknownList}`);
    }

    const packages = requested ?? allPackages;
    logger.info("Adding trusted publishers for %s packages", packages.length);

    const results = await trustPackages({
        packages,
        dryRun: args.dryRun,
        delayMs: args.delay,
        logger
    });

    logSummary(logger, results, Boolean(args.dryRun));

    const failed = results.filter(r => r.status === "failed");
    if (failed.length > 0) {
        process.exit(1);
    }
}

function logSummary(logger: ConsoleLogger, results: TrustResult[], dryRun: boolean) {
    const count = (status: TrustStatus) => results.filter(r => r.status === status).length;
    const created = count("created");
    const exists = count("exists");
    const missingCount = count("missing");
    const failed = count("failed");

    let summary = "Created %s, already there %s, not on npm %s, failed %s";
    if (dryRun) {
        summary =
            "Dry run, nothing was saved. Would create %s, already there %s, not on npm %s, failed %s";
    }
    logger.info(summary, created, exists, missingCount, failed);

    const missingResults = results.filter(r => r.status === "missing");
    const missingNames = missingResults.map(r => r.name);
    const missing = new Set(missingNames);
    if (missing.size > 0) {
        const missingList = [...missing].join(", ");
        logger.warning("Publish these once by hand, then run this again: %s", missingList);
    }
}

runTrust().catch(e => {
    console.error(e);
    process.exit(1);
});
