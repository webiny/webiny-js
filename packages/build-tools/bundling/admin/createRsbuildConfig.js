import fs from "fs";
import path from "path";
import { getRuntimeConfig } from "./getRuntimeConfig.js";
import { RUNTIME_CONFIG_PATH } from "./getRuntimeConfig.js";
import { pluginReact } from "@rsbuild/plugin-react";
import { pluginSass } from "@rsbuild/plugin-sass";
import { pluginTypeCheck } from "@rsbuild/plugin-type-check";
import tailwindcss from "@tailwindcss/postcss";
import { createImportValidatorPlugin } from "../importValidatorPlugin.js";
import { pluginSvg } from "../svg/pluginSvg.js";

export const createRsbuildConfig = ({ cwd }) => {
    const paths = getPaths(cwd);
    const envVars = getEnvVars();
    const mode = getMode();

    return /** @type {import("@rsbuild/core").RsbuildConfig} */ ({
        source: {
            entry: {
                index: paths.admin.entryFile
            },
            define: envVars
        },
        output: { distPath: { root: paths.admin.outputFolder } },
        mode,
        dev: { hmr: true },
        performance: {
            printFileSize: false
        },
        tools: {
            postcss: (_, { addPlugins }) => {
                addPlugins([
                    createInjectTailwindSourcePlugin(
                        path.join(paths.projectRootFolder, "extensions")
                    ),
                    createExcludeNonCodeFromTailwindScanPlugin(
                        getTailwindBasePath(paths.projectRootFolder)
                    ),
                    tailwindcss({
                        base: getTailwindBasePath(paths.projectRootFolder)
                    }),
                    createStripTailwindSourceLeftoverPlugin()
                ]);
            },
            rspack: {
                watchOptions: {
                    // Wait for dependency builds to finish before triggering a recompilation.
                    aggregateTimeout: 500,
                    ignored: ["**/node_modules/**", "**/.git/**"]
                }
            }
        },
        // Port precedence matches the served admin app (`webiny serve admin`): an explicit
        // WEBINY_ADMIN_PORT wins, then a PORT injected by the environment, then the 3001 default.
        //
        // An explicit port is strict, same rule the api runner follows. Auto-advancing off a busy
        // port is a reasonable default, but it's the wrong answer when something was pointed at the
        // port that was asked for: the dev proxy forwards to WEBINY_ADMIN_PORT, and a dev server that
        // quietly moved one along would just leave it forwarding into nothing.
        //
        // The port must be a number. Rsbuild compares the port it found with the configured one
        // using `!==`, so a string from the environment prints "port 3001 is in use, using port
        // 3001." even when 3001 was free.
        server: {
            port: Number(process.env.WEBINY_ADMIN_PORT || process.env.PORT || 3001),
            strictPort: Boolean(process.env.WEBINY_ADMIN_PORT),
            host: "0.0.0.0",
            // Serves `config.json` from the current env, as a deploy would write it.
            setup: ({ server }) => {
                server.middlewares.use(RUNTIME_CONFIG_PATH, (req, res) => {
                    res.setHeader("Content-Type", "application/json");
                    res.setHeader("Cache-Control", "no-store");
                    const config = getRuntimeConfig();
                    res.end(JSON.stringify(config));
                });
            }
        },
        html: {
            template: paths.projectRootFolder + "/public/index.html",
            /*
                The admin fetches `config.json` before it starts. Preloading it lets the browser
                fetch (or revalidate) it while the bundle downloads, not after. `crossorigin`
                matches the credentials mode of the admin's own `fetch`, so the preload is reused.
            */
            tags: [
                {
                    tag: "link",
                    attrs: {
                        rel: "preload",
                        href: RUNTIME_CONFIG_PATH,
                        as: "fetch",
                        crossorigin: "anonymous"
                    },
                    head: true
                }
            ]
        },
        plugins: [
            createImportValidatorPlugin(),
            pluginTypeCheck({
                tsCheckerOptions: {
                    typescript: { configFile: paths.admin.tsConfig },
                    async: mode === "development"
                }
            }),
            pluginReact({
                splitChunks: false
            }),
            pluginSass(),
            pluginSvg()
        ]
    });
};

const getPaths = cwd => {
    const adminRootFolderPath = cwd;
    const adminOutputFolderPath = path.join(adminRootFolderPath, "build");
    const adminEntryFilePath = path.join(adminRootFolderPath, "src", "index.tsx");

    const adminTsConfigFilePath = path.join(adminRootFolderPath, "tsconfig.json");

    return {
        projectRootFolder: process.cwd(),
        admin: {
            rootFolder: adminRootFolderPath,
            tsConfig: adminTsConfigFilePath,
            outputFolder: adminOutputFolderPath,
            entryFile: adminEntryFilePath
        }
    };
};

const getTailwindBasePath = projectRootFolderPath => {
    const adminUiPkgPath = path.join(projectRootFolderPath, "packages", "admin-ui");

    const isWebinyJsRepo = fs.existsSync(adminUiPkgPath);

    if (isWebinyJsRepo) {
        return path.join(projectRootFolderPath, "packages");
    }

    return path.join(projectRootFolderPath, "node_modules", "@webiny");
};

/*
    Injects an `@source` directive into the Tailwind CSS AST at build time, pointing to the
    given absolute path. https://tailwindcss.com/docs/functions-and-directives#source-directive
*/
const createInjectTailwindSourcePlugin = sourcePath => ({
    postcssPlugin: "inject-tailwind-source",
    Once(root) {
        root.prepend(`@source "${sourcePath}";`);
    }
});

/*
    Keeps files that can't hold a class name the app uses out of Tailwind's scan of the Webiny
    packages. Tailwind reads every file under `base` looking for class names, then registers each
    one as a build dependency. In a project that's `node_modules/@webiny`, about 38,000 files, and
    two thirds of them are type declarations, source maps, icons and docs. Skipping them cuts the
    scan to about 14,000 files.

    The generated CSS loses only classes that appeared in those files alone, such as the examples
    in a bundled agent skill's Markdown or in a type declaration. Code that uses a class has it in a
    `.js` file, which is still scanned, and the project's own extensions are scanned separately.
*/
const NON_CODE_FILES = ["**/*.d.ts", "**/*.map", "**/*.svg", "**/*.md", "**/*.mdx"];

const createExcludeNonCodeFromTailwindScanPlugin = basePath => ({
    postcssPlugin: "exclude-non-code-from-tailwind-scan",
    Once(root) {
        for (const pattern of NON_CODE_FILES) {
            root.prepend(`@source not "${path.join(basePath, pattern)}";`);
        }
    }
});

/*
    Removes any leftover `@source` at-rule from the output. Tailwind v4 strips the
    directive from files it processes, but `@tailwindcss/postcss` only processes
    files containing one of its trigger at-rules; for other files (e.g., pre-bundled
    component CSS imported through JS), the injected directive would otherwise
    survive into the production bundle, exposing the absolute build-machine path.
*/
const createStripTailwindSourceLeftoverPlugin = () => ({
    postcssPlugin: "strip-tailwind-source-leftover",
    Once(root) {
        root.walkAtRules("source", node => node.remove());
    }
});

/*
    Bakes the same values that go into `config.json` into the bundle as `process.env.*`, plus
    NODE_ENV, which switches React into the right mode and lets the minifier drop development-only
    code.

    Webiny's own admin code never reads them here: it reads `RuntimeConfig`, so one build can run on
    any environment. They stay available for project code that prefers `process.env`, which then
    has the values of the build and needs a rebuild to change them.
*/
const getEnvVars = () => {
    const nodeEnv = process.env.NODE_ENV || "development";
    const envVars = {
        "process.env": "{}",
        "process.env.NODE_ENV": JSON.stringify(nodeEnv)
    };

    const runtimeConfig = getRuntimeConfig();
    for (const key of Object.keys(runtimeConfig)) {
        envVars[`process.env.${key}`] = JSON.stringify(runtimeConfig[key]);
    }

    return envVars;
};

const getMode = () => {
    return process.env.NODE_ENV === "production" ? "production" : "development";
};
