import path from "path";

const SVG_LOADER_PATH = path.join(import.meta.dirname, "svgLoader.js");
const SVG_URL_LOADER_PATH = path.join(import.meta.dirname, "svgUrlLoader.js");

const SCRIPT_ISSUER_REGEX = /\.(?:js|jsx|mjs|cjs|ts|tsx|mts|cts)$/;

/**
 * Replaces Rsbuild's SVG rule. When a script imports an `.svg` file, it gets a named
 * `ReactComponent` export (see `svgLoader.js`) and the file URL as the default export
 * (see `svgUrlLoader.js`).
 *
 * `include` limits which SVG files become components. Others are plain assets (a URL).
 *
 * The plugin name and the `svgr` and `url` loader IDs match `@rsbuild/plugin-svgr`, which this
 * plugin replaces. In package builds, rslib looks for the two loader IDs and, when it finds them,
 * turns the URL export into an import of the emitted SVG file. The name makes rslib's asset
 * plugin run after this one. `assertSvgModules` fails the package build if this stops working.
 */
export const pluginSvg = ({ include } = {}) => ({
    name: "rsbuild:svgr",
    setup(api) {
        api.modifyBundlerChain((chain, { CHAIN_ID, environment }) => {
            const { dataUriLimit } = environment.config.output;
            const maxSize = typeof dataUriLimit === "number" ? dataUriLimit : dataUriLimit.svg;

            let generator = {};
            if (chain.module.rules.has(CHAIN_ID.RULE.SVG)) {
                generator = chain.module.rules
                    .get(CHAIN_ID.RULE.SVG)
                    .oneOfs.get(CHAIN_ID.ONE_OF.SVG_URL)
                    .get("generator");
                chain.module.rules.delete(CHAIN_ID.RULE.SVG);
            }

            const rule = chain.module.rule(CHAIN_ID.RULE.SVG).test(/\.svg$/);

            rule.oneOf(CHAIN_ID.ONE_OF.SVG_URL)
                .type("asset/resource")
                .resourceQuery(/^\?url$/)
                .set("generator", generator);

            const componentRule = rule
                .oneOf(CHAIN_ID.ONE_OF.SVG)
                .type("javascript/auto")
                .set("issuer", SCRIPT_ISSUER_REGEX);

            if (include) {
                componentRule.include.add(include);
            }

            // Loaders run bottom to top: `url` first, then `svgr`.
            componentRule.use(CHAIN_ID.USE.SVGR).loader(SVG_LOADER_PATH);
            componentRule
                .use(CHAIN_ID.USE.URL)
                .loader(SVG_URL_LOADER_PATH)
                .options({ limit: maxSize, name: generator?.filename });

            rule.oneOf(CHAIN_ID.ONE_OF.SVG_ASSET)
                .type("asset")
                .parser({ dataUrlCondition: { maxSize } })
                .set("generator", generator);
        });
    }
});
