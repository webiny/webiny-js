import { getCompilerName } from "./getCompilerName.js";

// Each compiler has its own file. `tsc` accepts one written by `tsrs` and then skips its own check.
// The source hashes in `scripts` exclude both names.
export function getBuildInfoFileName() {
    const compilerName = getCompilerName();

    if (compilerName === "tsrs") {
        return "tsconfig.build.tsrs.tsbuildinfo";
    }

    return "tsconfig.build.tsbuildinfo";
}
