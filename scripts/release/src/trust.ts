#!/usr/bin/env node
/**
 * Adds the npm trusted publisher entries that let our release workflows publish without a token.
 * Run it locally, logged in to npm as an owner of the packages:
 *
 *   yarn release:trust                              # every public package
 *   yarn release:trust --package @webiny/telemetry  # one package, e.g. to test
 *   yarn release:trust --dryRun                     # npm validates, nothing is saved
 *
 * npm asks for 2FA on the first call and offers to skip it for the next 5 minutes. Re-running is
 * safe: entries that already exist are skipped.
 */
import { execa } from "execa";
import semver from "semver";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { ConsoleLogger } from "./ConsoleLogger.js";
import { listPublicPackages } from "./listPublicPackages.js";
import { trustPackages } from "./trustPackages.js";

// The first npm version with the `npm trust` command.
const MIN_NPM_VERSION = "11.15.0";

interface TrustArgs {
    package?: string | string[];
    dryRun?: boolean;
    delay?: number;
}

async function runTrust() {
    const logger = new ConsoleLogger();
    const args = yargs(hideBin(process.argv)).version(false).parseSync() as TrustArgs;

    const { stdout: npmVersion } = await execa("npm", ["--version"]);
    if (semver.lt(npmVersion.trim(), MIN_NPM_VERSION)) {
        throw Error(
            `npm ${npmVersion.trim()} has no "npm trust" command. Install ${MIN_NPM_VERSION} or newer.`
        );
    }

    const allPackages = listPublicPackages().map(pkg => pkg.name);
    const requested = args.package ? [args.package].flat() : undefined;

    const unknown = requested?.filter(name => !allPackages.includes(name)) ?? [];
    if (unknown.length > 0) {
        throw Error(`Not a public package in this repo: ${unknown.join(", ")}`);
    }

    const packages = requested ?? allPackages;
    logger.info("Adding trusted publishers for %s packages", packages.length);

    const results = await trustPackages({
        packages,
        dryRun: args.dryRun,
        delayMs: args.delay,
        logger
    });

    const count = (status: string) => results.filter(r => r.status === status).length;
    logger.info(
        args.dryRun
            ? "Dry run, nothing was saved. Would create %s, already there %s, not on npm %s, failed %s"
            : "Created %s, already there %s, not on npm %s, failed %s",
        count("created"),
        count("exists"),
        count("missing"),
        count("failed")
    );

    const missing = [...new Set(results.filter(r => r.status === "missing").map(r => r.name))];
    if (missing.length > 0) {
        logger.warning("Publish these once by hand, then run this again: %s", missing.join(", "));
    }

    if (count("failed") > 0) {
        process.exit(1);
    }
}

runTrust().catch(e => {
    console.error(e);
    process.exit(1);
});
