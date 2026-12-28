import { getTscBinaryPath } from "./getTscBinaryPath.js";
import { getTsrsBinaryPath } from "./getTsrsBinaryPath.js";

export async function getCompilerPath() {
    if (process.env.WEBINY_BUILD_TSRS === "true") {
        return getTsrsBinaryPath();
    }

    return getTscBinaryPath();
}
