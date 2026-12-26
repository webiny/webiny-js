// Takes argv as cli-core's own parser returns it. That parser knows which global options take a
// value, so `--log-level debug watch` still reads `watch` as the command.
export const isWatchRun = (argv: { _?: Array<string | number> }) => {
    return argv._?.[0] === "watch";
};
