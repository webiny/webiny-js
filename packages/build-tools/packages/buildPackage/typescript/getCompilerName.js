export function getCompilerName() {
    return process.env.WEBINY_BUILD_TSRS === "true" ? "tsrs" : "tsc";
}
