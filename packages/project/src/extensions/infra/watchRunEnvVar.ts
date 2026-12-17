// Set to "true" for a `webiny watch` run, which `<Infra.IsLocalDev>` reads as local development. cli-core sets it before the project SDK starts, because
// starting the SDK renders the config, and every render in the run has to see the same value.
export const WATCH_RUN_ENV_VAR = "WEBINY_WATCH_RUN";
