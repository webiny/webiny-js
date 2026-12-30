import path from "path";
import fs from "fs";
import { dirname } from "path";
import glob from "fast-glob";
import { pluginSvg } from "../../bundling/svg/pluginSvg.js";
import { assertSvgModules } from "./assertSvgModules.js";

const COMPILE_EXTENSIONS = [".js", ".jsx", ".ts", ".tsx"];
const SKIP_EXTENSIONS = [".d.ts"];

export const rslibCompile = async ({ cwd, outputDir, compileSvg = true }) => {
    const distRoot = outputDir || path.join(cwd, "dist");

    // Copy non-compilable files (assets, json, graphql, etc.) as-is.
    const pattern = path.join(cwd, "src/**/*.*").replace(/\\/g, "/");
    const allFiles = glob.sync(pattern, { onlyFiles: true, dot: true });

    for (const file of allFiles) {
        const shouldCompile = COMPILE_EXTENSIONS.some(ext => file.endsWith(ext));
        const shouldSkip = SKIP_EXTENSIONS.some(ext => file.endsWith(ext));

        if (!shouldCompile || shouldSkip) {
            const destPath = file.replace(path.join(cwd, "src"), distRoot);
            fs.mkdirSync(dirname(destPath), { recursive: true });
            fs.copyFileSync(file, destPath);
        }
    }

    // Must be a dynamic import. @rslib/core statically loads rspack's native
    // binding. Workers that also run createBuildAdmin load a different rspack
    // version via rsbuild, so two native binaries end up in the same process
    // and cause a SIGSEGV. Deferring the import keeps each rspack isolated to
    // the workers that actually need it.
    const { createRslib } = await import("@rslib/core");

    const entryExtensions = ["ts", "tsx", "js", "jsx"];
    if (compileSvg) {
        /*
         * rslib runs SVGs through pluginSvg and emits a .js React-component module
         * alongside the copied .svg asset.
         */
        entryExtensions.push("svg");
    }

    // One pattern, not one per file type: with two patterns, rslib skipped one of the SVG files.
    const entryPattern = `./src/**/*.{${entryExtensions.join(",")}}`;

    const rslib = await createRslib({
        cwd,
        config: {
            lib: [{ format: "esm", bundle: false }],
            source: {
                entry: [entryPattern],
                alias: { "~": "./src" }
            },
            output: {
                target: "web",
                distPath: { root: path.relative(cwd, distRoot) || "." },
                cleanDistPath: false,
                sourceMap: { js: "source-map" },
                // mixedImport emits each SVG as a static asset for the default URL
                // export. Without a hash, two files named the same (e.g. fullscreen.svg
                // in different dirs) collide at static/svg/fullscreen.svg.
                // loader-utils [ext] has no leading dot, so "[name].[hash][ext]" produces
                // "foo.hashsvg". Use an explicit ".svg" suffix instead.
                filename: { svg: "[name].[contenthash:8].svg" }
            },
            plugins: [pluginSvg()]
        }
    });

    const { close } = await rslib.build();
    await close();

    if (compileSvg) {
        assertSvgModules({ cwd, distRoot });
    }
};
