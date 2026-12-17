import { WATCH_RUN_ENV_VAR } from "@webiny/project/extensions/infra/watchRunEnvVar.js";

// Takes argv as cli-core's own parser returns it. That parser knows which global options take a
// value, so `--log-level debug watch` still reads `watch` as the command.
export const markWatchRun = (argv: { _: Array<string | number> }) => {
    if (argv._[0] === "watch") {
        process.env[WATCH_RUN_ENV_VAR] = "true";
    }
};
