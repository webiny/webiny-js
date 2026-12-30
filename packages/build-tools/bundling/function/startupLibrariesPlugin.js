/*
 * Libraries the API loads with `await import()` inside the function that needs them. Most requests
 * never use them, and one ordinary import anywhere puts the whole library back into startup.
 */
const ON_DEMAND_LIBRARIES = [
    { name: "nodemailer", folder: "/node_modules/nodemailer/" },
    { name: "@modelcontextprotocol/sdk", folder: "/node_modules/@modelcontextprotocol/sdk/" },
    { name: "ai", folder: "/node_modules/ai/" },
    { name: "@webiny/lexical-converter", folder: "/packages/lexical-converter/" },
    { name: "cheerio", folder: "/node_modules/cheerio/" },
    { name: "happy-dom", folder: "/node_modules/happy-dom/" }
];

const PLUGIN_NAME = "StartupLibrariesPlugin";

const getPath = module => (module.resource || "").replaceAll("\\", "/");

/**
 * Fails the build when one of `ON_DEMAND_LIBRARIES` is in the files that load at startup, and names
 * the files that import it.
 */
export const createStartupLibrariesPlugin = () => {
    return {
        apply(compiler) {
            compiler.hooks.compilation.tap(PLUGIN_NAME, compilation => {
                // Before `optimizeChunkModules`, which merges modules and hides who imports what.
                compilation.hooks.afterOptimizeModules.tap(PLUGIN_NAME, modules => {
                    const { chunkGraph, moduleGraph } = compilation;
                    const importers = new Map();

                    const loadsAtStartup = module => {
                        const chunks = [...chunkGraph.getModuleChunksIterable(module)];
                        return chunks.some(chunk => chunk.canBeInitial());
                    };

                    for (const module of modules) {
                        const modulePath = getPath(module);
                        const library = ON_DEMAND_LIBRARIES.find(({ folder }) => {
                            return modulePath.includes(folder);
                        });
                        if (!library || !loadsAtStartup(module)) {
                            continue;
                        }

                        const files = importers.get(library.name) ?? new Set();
                        importers.set(library.name, files);

                        for (const connection of moduleGraph.getIncomingConnections(module)) {
                            const { originModule, dependency } = connection;
                            if (!originModule || dependency.type === "import()") {
                                continue;
                            }
                            const importer = getPath(originModule);
                            if (
                                !importer.includes(library.folder) &&
                                loadsAtStartup(originModule)
                            ) {
                                files.add(importer);
                            }
                        }
                    }

                    for (const [library, files] of importers) {
                        const list = [...files].map(file => `  - ${file}`).join("\n");
                        const error = new Error(
                            `"${library}" loads every time the API starts. Load it with \`await import()\` inside the function that uses it. Imported by:\n${list}`
                        );
                        error.name = "StartupLibraryError";
                        error.hideStack = true;
                        compilation.errors.push(error);
                    }
                });
            });
        }
    };
};
