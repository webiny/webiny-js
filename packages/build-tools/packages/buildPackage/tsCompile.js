import { replaceTscAliases } from "./tsAliasReplacer.js";
import { runTypeCompiler } from "./runTypeCompiler.js";

export const tsCompile = async options => {
    const distDir = await runTypeCompiler(options);

    if (!options.checkOnly) {
        const cwd = options.cwd || process.cwd();
        await replaceTscAliases({ distDir, cwd, debug: options.debug });
    }
};
