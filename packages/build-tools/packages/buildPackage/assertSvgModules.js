import fs from "fs";
import path from "path";
import glob from "fast-glob";

/**
 * Checks that every SVG in `src` was built into a working module in `distRoot`.
 *
 * `pluginSvg` relies on rslib recognizing it as `@rsbuild/plugin-svgr` (see `pluginSvg.js`).
 * rslib then turns the URL export into an import of the emitted SVG file. If a future rslib
 * stops doing that, the build still passes, but the package ships a broken URL export. This
 * check turns that into a failed build.
 */

const VALID_URL_EXPORT_REGEX = /__rslib_svgr_url__\d+__|"data:image\/svg\+xml/;

export const assertSvgModules = ({ cwd, distRoot }) => {
    const srcRoot = path.join(cwd, "src");
    const pattern = path.join(srcRoot, "**/*.svg").replace(/\\/g, "/");
    const svgFiles = glob.sync(pattern, { onlyFiles: true });

    const broken = [];
    for (const svgFile of svgFiles) {
        const relativePath = path.relative(srcRoot, svgFile);
        const modulePath = path.join(distRoot, relativePath).replace(/\.svg$/, ".js");

        if (!fs.existsSync(modulePath)) {
            broken.push(`${relativePath}: no module was emitted.`);
            continue;
        }

        const code = fs.readFileSync(modulePath, "utf8");
        if (!VALID_URL_EXPORT_REGEX.test(code)) {
            broken.push(`${relativePath}: the default export is not an import of the SVG file.`);
        }
    }

    if (broken.length === 0) {
        return;
    }

    const message = [
        "SVG modules were built incorrectly. rslib probably no longer treats `pluginSvg` as `@rsbuild/plugin-svgr`.",
        ...broken
    ].join("\n");
    throw new Error(message);
};
