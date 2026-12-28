import * as rimraf from "rimraf";
import { join } from "path";
import fs from "node:fs";
import { rslibCompile } from "./buildPackage/rslibCompile.js";
import { runTypeCompiler } from "./buildPackage/tsCompile.js";
import { replaceTscAliases } from "./buildPackage/tsAliasReplacer.js";
import { copyToDist } from "./buildPackage/copyToDist.js";
import { validateEsmImports } from "./buildPackage/validateEsmImports.js";

export default async options => {
    const start = new Date();

    if (!options.cwd) {
        options.cwd = "";
    }
    const { cwd = "" } = options;

    rimraf.sync(join(cwd, "*.tsbuildinfo"), { glob: true });

    options.logs !== false && console.log("Building...");

    // Make sure `overrides` is an object.
    if (options.overrides && typeof options.overrides === "string") {
        options.overrides = JSON.parse(options.overrides);
    }

    const distDir = join(cwd, "dist");

    if (options.safeReplace) {
        await buildWithSafeReplace(options, distDir);
    } else {
        await buildDirect(options, distDir);
    }

    const duration = (new Date() - start) / 1000;
    options.logs !== false && console.log(`Done! Build finished in ${duration + "s"}.`);

    return { duration };
};

/**
 * The type compiler is a separate process, so it runs while this one checks the imports and
 * compiles the code. Both have to finish first: `rslibCompile` also copies the `.d.ts` files
 * from `src`, and `replaceTscAliases` has to see those too.
 */
async function compile(options) {
    const compileCode = async () => {
        await validateEsmImports({ cwd: options.cwd, logs: options.logs });
        await rslibCompile(options);
    };

    const [code, types] = await Promise.allSettled([compileCode(), runTypeCompiler(options)]);

    for (const result of [code, types]) {
        if (result.status === "rejected") {
            throw result.reason;
        }
    }

    await replaceTscAliases({ distDir: types.value, cwd: options.cwd, debug: options.debug });
}

async function buildDirect(options, distDir) {
    // Clear dist/ contents without removing the directory itself.
    // node_modules/@webiny/<pkg> symlinks directly to dist/, so deleting
    // the directory would leave a dangling symlink and break Rspack resolution.
    if (fs.existsSync(distDir)) {
        for (const entry of fs.readdirSync(distDir)) {
            fs.rmSync(join(distDir, entry), { recursive: true, force: true });
        }
    }

    await compile(options);

    options.logs !== false && console.log("Copying meta files...");
    copyToDist("package.json", options);
    copyToDist("LICENSE", options);
}

async function buildWithSafeReplace(options, distDir) {
    const stagingDir = distDir + "._build";

    // Clean up any leftover staging dir from a previous failed build.
    if (fs.existsSync(stagingDir)) {
        fs.rmSync(stagingDir, { recursive: true, force: true });
    }
    fs.mkdirSync(stagingDir, { recursive: true });

    const stagingOptions = { ...options, outputDir: stagingDir };

    await compile(stagingOptions);

    stagingOptions.logs !== false && console.log("Copying meta files...");
    copyToDist("package.json", stagingOptions);
    copyToDist("LICENSE", stagingOptions);

    // Fast-swap: clear dist contents and move staged files in.
    if (fs.existsSync(distDir)) {
        for (const entry of fs.readdirSync(distDir)) {
            fs.rmSync(join(distDir, entry), { recursive: true, force: true });
        }
    } else {
        fs.mkdirSync(distDir, { recursive: true });
    }

    for (const entry of fs.readdirSync(stagingDir)) {
        fs.renameSync(join(stagingDir, entry), join(distDir, entry));
    }

    fs.rmSync(stagingDir, { recursive: true, force: true });
}
