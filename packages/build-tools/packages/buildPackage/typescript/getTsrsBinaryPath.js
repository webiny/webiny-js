import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import url from "node:url";

// `tsrs` picks the binary for the current platform in this file, but does not export it.
// Its public launcher starts a second Node process, which adds about 40 ms to every package.
const GET_EXE_PATH = "lib/getExePath.js";

export async function getTsrsBinaryPath() {
    const require = module.createRequire(import.meta.url);
    const packageJsonPath = require.resolve("tsrs/package.json");
    const packageDir = path.dirname(packageJsonPath);
    const modulePath = path.join(packageDir, GET_EXE_PATH);
    const moduleUrl = url.pathToFileURL(modulePath);

    const { default: getExePath } = await import(moduleUrl.href);

    return getExePath({ fs, module, path, url });
}
