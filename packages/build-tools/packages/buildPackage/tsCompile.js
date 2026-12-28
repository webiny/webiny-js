import { join, resolve } from "path";
import fs from "node:fs";
import merge from "lodash/merge.js";
import { replaceTscAliases } from "./tsAliasReplacer.js";
import { getBuildInfoFileName } from "./typescript/getBuildInfoFileName.js";
import { getCompilerPath } from "./typescript/getCompilerPath.js";
import { readTsConfig } from "./typescript/readTsConfig.js";
import { runTsc } from "./typescript/runTsc.js";
import { writeTempTsConfig } from "./typescript/writeTempTsConfig.js";

/**
 * Runs the type compiler. In the declarations it writes, the `~` alias is not replaced yet.
 */
export const runTypeCompiler = async ({
    cwd = "",
    overrides,
    debug,
    outputDir,
    checkOnly = false
}) => {
    const normalizedCwd = cwd || process.cwd();
    const compilerPath = await getCompilerPath();

    const originalConfigPath = join(normalizedCwd, "tsconfig.build.json");
    let tsConfigPath = originalConfigPath;
    let tempConfigPath = null;
    let resolvedOutDir = null;

    const hasOverrides = overrides?.tsConfig || outputDir;

    if (hasOverrides) {
        let config = readTsConfig(originalConfigPath);

        if (overrides?.tsConfig) {
            if (typeof overrides.tsConfig === "function") {
                config = overrides.tsConfig(config);
            } else {
                merge(config, overrides.tsConfig);
            }

            if (debug) {
                console.log(`"tsconfig.build.json" overridden. New config:`);
                console.log(config);
            }
        }

        if (outputDir) {
            config.compilerOptions = config.compilerOptions || {};
            config.compilerOptions.outDir = outputDir;
            config.compilerOptions.declarationDir = outputDir;
        }

        resolvedOutDir = config.compilerOptions?.outDir;
        tempConfigPath = writeTempTsConfig(normalizedCwd, config);
        tsConfigPath = tempConfigPath;
    }

    try {
        const buildInfoFileName = getBuildInfoFileName();
        const buildInfoPath = join(normalizedCwd, buildInfoFileName);
        const args = ["-p", tsConfigPath, "--tsBuildInfoFile", buildInfoPath];

        if (checkOnly) {
            args.push("--noEmit");
        }

        await runTsc(compilerPath, args, normalizedCwd);
    } finally {
        if (tempConfigPath) {
            fs.rmSync(tempConfigPath, { force: true });
        }
    }

    return outputDir || resolveDistDir(normalizedCwd, originalConfigPath, resolvedOutDir);
};

export const tsCompile = async options => {
    const distDir = await runTypeCompiler(options);

    if (!options.checkOnly) {
        const cwd = options.cwd || process.cwd();
        await replaceTscAliases({ distDir, cwd, debug: options.debug });
    }
};

function resolveDistDir(cwd, configPath, overriddenOutDir) {
    if (overriddenOutDir) {
        return resolve(cwd, overriddenOutDir);
    }
    const config = readTsConfig(configPath);
    const outDir = config.compilerOptions?.outDir;
    if (outDir) {
        return resolve(cwd, outDir);
    }
    return join(cwd, "dist");
}
