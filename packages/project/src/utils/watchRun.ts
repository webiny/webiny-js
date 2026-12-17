/*
 * Marks a CLI run as `webiny watch`, so `webiny.config.tsx` can tell local development from a build
 * that will be deployed (`<Infra.Watch.Is>`). The bins call `markWatchRun` before `Cli.init`,
 * because the CLI renders the config while it starts, before it knows which command runs. Every
 * render in the run then sees the same value. Child processes inherit it.
 */
export const WATCH_RUN_ENV_VAR = "WEBINY_WATCH_RUN";

export const markWatchRun = (argv: string[] = process.argv.slice(2)): void => {
    const command = argv.find(arg => !arg.startsWith("-"));
    if (command === "watch") {
        process.env[WATCH_RUN_ENV_VAR] = "true";
    }
};

export const isWatchRun = (): boolean => {
    return process.env[WATCH_RUN_ENV_VAR] === "true";
};
