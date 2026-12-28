import yargs from "yargs";
import { writeJsonFileSync } from "write-json-file";
import { getBatches } from "./getBatches";
import { META_FILE_PATH } from "./constants";
import { getBuildMeta } from "./getBuildMeta";
import { buildPackage } from "./buildSinglePackage";
import { getHardwareInfo } from "./getHardwareInfo";
import { execa } from "execa";
import { getCompilerPath } from "@webiny/build-tools/packages/buildPackage/typescript/getCompilerPath.js";
// @ts-expect-error
import notifier from "toasted-notifier";

import os from "os";
import path from "path";
import { hideBin } from "yargs/helpers";
import { PackageScheduler } from "./PackageScheduler";
import { BatchTracker } from "./BatchTracker";
import { queueMetaWrite } from "./writeMetaQueue";
import { createReporter } from "./reporter";
import { previewBuild } from "./previewBuild";
import { getPackagesWhitelist } from "./getPackagesWhitelist";
import { warnIfNoCodeGraph } from "./warnIfNoCodeGraph";

const argv = yargs(hideBin(process.argv)).parse();

const projectFolder = path.basename(process.cwd());

const sendNotification = (title: string, message: string) => {
    try {
        notifier.notify({ title, message });
    } catch {
        // Ignore — notification is best-effort (e.g. terminal-notifier may not support this arch).
    }
};

interface BuildOptions {
    p?: string | string[];
    debug?: boolean;
    cache?: boolean;
    buildOverrides?: string;
    safeReplace?: boolean;
    /**
     * Emit newline-delimited JSON progress events on stdout instead of the interactive
     * Listr UI, so an external tool (IDE, CI dashboard) can render its own progress.
     * See `reporter.ts` for the event schema.
     */
    json?: boolean;
    /**
     * Report how many packages are already built and how many need to be (re)built,
     * then exit without building anything. Combine with `--json` to poll it as a
     * status indicator. See `previewBuild.ts`.
     */
    preview?: boolean;
}

// One package per CPU. Starting every ready package at once (up to ~25, each with a 4 GB heap
// limit) would exhaust the memory of a standard 4-CPU / 16 GB CI runner.
const concurrency = os.availableParallelism();

export const buildPackages = async () => {
    const options = argv as BuildOptions;

    const reporter = createReporter(options.json === true);

    warnIfNoCodeGraph();

    if (options.preview === true) {
        // Nothing below this point runs: a preview reports the plan and stops. Notably,
        // it also skips the `tsc --version` check, which nothing in a preview needs.
        await previewBuild(options, reporter);
        return;
    }

    // Captured rather than inherited: in JSON mode stdout carries the event stream, and
    // in text mode the reporter needs to print this after the hardware report.
    const compilerPath = await getCompilerPath();
    const tscVersion = await execa(compilerPath, ["--version"]);

    const hardware = getHardwareInfo();

    reporter.info({
        projectFolder,
        runner: process.env.RUNNER_NAME || "N/A",
        concurrency,
        ...hardware,
        tscVersion: tscVersion.stdout?.trim() ?? ""
    });

    const packagesWhitelist = getPackagesWhitelist(options.p);

    const {
        batches,
        dependencies,
        packagesNoCache,
        packagesUseCache,
        restoredFromCache,
        cacheEnabled,
        allPackages,
        buildKeys
    } = await getBatches({
        cache: options.cache ?? true,
        packagesWhitelist
    });

    const start = Date.now();

    reporter.plan({
        totalPackages: allPackages.length,
        cacheEnabled,
        packages: packagesNoCache.map(pkg => pkg.packageJson.name),
        cachedPackages: packagesUseCache.map(pkg => pkg.packageJson.name),
        restoredPackages: restoredFromCache.map(pkg => pkg.packageJson.name),
        // A single package is built directly, without batching.
        batches: allPackages.length === 1 ? 0 : batches.length
    });

    if (!packagesNoCache.length) {
        reporter.end({ success: true, duration: 0, built: 0, failed: 0, errors: [] });
        return;
    }

    if (allPackages.length === 1) {
        const [pkg] = allPackages;

        reporter.packageStart(pkg.packageJson.name, 0);

        try {
            await buildPackage(pkg, {
                buildOverrides: options.buildOverrides,
                stdio: reporter.machineReadable
                    ? undefined
                    : ["inherit", "inherit", "inherit", "ipc"],
                safeReplace: options.safeReplace
            });

            // Record the dependency-aware build key so a later build treats this
            // package as a cache hit (the cache→dist copy is then skipped when
            // dist already matches — content hash).
            const meta = getBuildMeta();
            meta.packages[pkg.packageJson.name] = {
                sourceHash: buildKeys.get(pkg.name) ?? ""
            };
            writeJsonFileSync(META_FILE_PATH, meta);

            const duration = Date.now() - start;
            reporter.packageEnd({ name: pkg.packageJson.name, batch: 0, duration });

            sendNotification(`Webiny Build (${projectFolder})`, "Build completed successfully");

            reporter.end({
                success: true,
                duration: duration / 1000,
                built: 1,
                failed: 0,
                errors: []
            });
        } catch (err) {
            const error = err as Error;
            const duration = Date.now() - start;

            reporter.packageEnd({
                name: pkg.packageJson.name,
                batch: 0,
                duration,
                error: error.message
            });

            sendNotification(`Webiny Build (${projectFolder})`, "Build failed");

            reporter.end({
                success: false,
                duration: duration / 1000,
                built: 0,
                failed: 1,
                errors: [{ name: pkg.packageJson.name, message: error.message }]
            });

            // In JSON mode the failure is already fully described by the event stream,
            // so rethrowing would only add an unparseable stack trace to the output.
            if (reporter.machineReadable) {
                process.exit(1);
            }

            throw err;
        }

        return;
    }

    const succeededPackages = new Set<string>();
    const errors: { name: string; message: string }[] = [];
    const tracker = new BatchTracker(batches, reporter);

    const buildAndReport = async (name: string, onBuilt: () => void) => {
        const pkg = allPackages.find(pkg => pkg.name === name)!;
        const batch = tracker.getBatchNumber(name);
        const packageStart = Date.now();

        tracker.packageStarted(name);
        reporter.packageStart(name, batch);

        try {
            await buildPackage(pkg, {
                buildOverrides: options.buildOverrides,
                safeReplace: options.safeReplace,
                onBuilt
            });

            // Store the dependency-aware build key.
            await queueMetaWrite(async () => {
                const currentMeta = getBuildMeta();
                currentMeta.packages[name] = { sourceHash: buildKeys.get(name) ?? "" };
                return writeJsonFileSync(META_FILE_PATH, currentMeta);
            });

            succeededPackages.add(name);
            reporter.packageEnd({ name, batch, duration: Date.now() - packageStart });
            tracker.packageSettled(name, true);
        } catch (err) {
            const { message } = err as Error;

            errors.push({ name, message });
            reporter.packageEnd({
                name,
                batch,
                duration: Date.now() - packageStart,
                error: message
            });
            tracker.packageSettled(name, false);

            throw err;
        }
    };

    const scheduler = new PackageScheduler({
        packages: batches.flat(),
        dependencies,
        concurrency,
        build: buildAndReport
    });

    const skippedPackages = await scheduler.run();
    tracker.packagesSkipped(skippedPackages);

    const duration = (Date.now() - start) / 1000;

    if (errors.length) {
        sendNotification(
            `Webiny Build (${projectFolder})`,
            `Build failed after ${duration} seconds`
        );

        reporter.end({
            success: false,
            duration,
            built: succeededPackages.size,
            failed: errors.length,
            skipped: skippedPackages.length,
            skippedPackages,
            errors
        });

        process.exit(1);
    }

    sendNotification(`Webiny Build (${projectFolder})`, `Build finished in ${duration} seconds`);

    reporter.end({
        success: true,
        duration,
        built: succeededPackages.size,
        failed: 0,
        skipped: 0,
        skippedPackages: [],
        errors: []
    });
};
