import { getCompilerName } from "./getCompilerName.js";
import { getTscBinaryPath } from "./getTscBinaryPath.js";
import { getTsrsBinaryPath } from "./getTsrsBinaryPath.js";

export async function getCompilerPath() {
    const compilerName = getCompilerName();

    if (compilerName === "tsrs") {
        return getTsrsBinaryPath();
    }

    return getTscBinaryPath();
}
