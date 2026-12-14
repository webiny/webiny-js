import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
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
            // The bootstrap loads `config.json`, then imports the project's entry.
            entry: {
                index: BOOTSTRAP_FILE_PATH
            },
            define: envVars
        },
        resolve: {
            alias: {
                __webiny_admin_entry__: paths.admin.entryFile
            }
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
                    res.end(JSON.stringify(getRuntimeConfig()));
                });
            }
        },
        html: {
            template: paths.projectRootFolder + "/public/index.html"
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

const BOOTSTRAP_FILE_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), "bootstrap.js");

// Where the bootstrap fetches the config from, and where the build writes it.
const RUNTIME_CONFIG_PATH = "/config.json";

const isAdminEnvVar = key => /^REACT_APP_/i.test(key) || /^WEBINY_ADMIN_/i.test(key);

/**
 * The values for `config.json`: every `REACT_APP_*` and `WEBINY_ADMIN_*` env var, the same set the
 * bundle has always been given. The admin reads them when the page loads, through `RuntimeConfig`.
 */
export const getRuntimeConfig = () => {
    const config = {};
    for (const key of Object.keys(process.env).sort()) {
        // WEBINY_ADMIN_PORT is the dev server's own port, not something the admin reads.
        if (isAdminEnvVar(key) && key !== "WEBINY_ADMIN_PORT" && process.env[key] !== undefined) {
            config[key] = process.env[key];
        }
    }
    return config;
};

/**
 * Writes `config.json` into the build output, from the build's own env. A deploy to another
 * environment replaces the file and keeps the bundle.
 */
export const writeRuntimeConfig = ({ cwd }) => {
    const filePath = path.join(getPaths(cwd).admin.outputFolder, RUNTIME_CONFIG_PATH);
    fs.writeFileSync(filePath, JSON.stringify(getRuntimeConfig(), null, 4));
};

/*
    Still bakes the same vars into the bundle as `process.env.*`, so project extensions that read
    `process.env.REACT_APP_*` keep working. Webiny's own code reads the per-environment ones from
    `config.json` instead.
*/
const getEnvVars = () => {
    const raw = Object.keys(process.env)
        .filter(isAdminEnvVar)
        .reduce(
            (env, key) => {
                env[key] = process.env[key];
                return env;
            },
            {
                // Useful for determining whether we're running in production mode.
                // Most importantly, it switches React into the correct mode.
                NODE_ENV: process.env.NODE_ENV || "development"
            }
        );

    // Stringify all values so we can feed into Webpack DefinePlugin.
    // Provide values one by one, not as a single process.env object,
    // because otherwise plugin will put a big JSON object every time process.env is used in code.
    // This way minifier also removes redundant code on prod (like if(process.env.NODE_ENV === 'development')).
    const envVarsAsStrings = {
        "process.env": "{}"
    };
    for (const key of Object.keys(raw)) {
        envVarsAsStrings[`process.env.${key}`] = JSON.stringify(raw[key]);
    }

    return envVarsAsStrings;
};

const getMode = () => {
    return process.env.NODE_ENV === "production" ? "production" : "development";
};
