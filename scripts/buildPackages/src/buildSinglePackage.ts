import type { Package } from "./types";
import { COMPILE_CACHE_FOLDER_PATH } from "./constants";
import { getPackageCachePaths } from "./getPackageCachePaths";
import { fork, type StdioOptions } from "child_process";
import path from "path";
import { deserializeError } from "serialize-error";

export interface BuildPackageOptions {
    buildOverrides?: string;
    stdio?: StdioOptions;
    safeReplace?: boolean;
    onBuilt?: () => void;
}

export const buildPackage = async (pkg: Package, options: BuildPackageOptions = {}) => {
    const workerPath = path.join(import.meta.dirname, "buildPackageWorker.ts");

    const buildOverrides = JSON.parse(options.buildOverrides || "{}");
    const safeReplace = options.safeReplace === true;
    const cachePaths = getPackageCachePaths(pkg);
    const workerOptions = JSON.stringify({ buildOverrides, safeReplace, cachePaths });

    // Every worker loads the same build tools. With this, Node compiles their code only once.
    const compileCachePath = path.resolve(COMPILE_CACHE_FOLDER_PATH);

    const childProcess = fork(workerPath, [workerOptions], {
        env: { NODE_COMPILE_CACHE: compileCachePath, ...process.env },
        cwd: pkg.packageFolder,
        // Without this, the worker inherits the flags that load `tsx`.
        execArgv: [],
        stdio: options.stdio || ["pipe", "pipe", "pipe", "ipc"]
    });

    await new Promise<void>((resolve, reject) => {
        childProcess.on("message", (message: Record<string, any>) => {
            if (message.type === "error") {
                const error = deserializeError(message.error);
                return reject(error);
            }

            if (message.type === "built") {
                options.onBuilt?.();
                return;
            }

            return resolve();
        });

        // A worker that dies before reporting back (e.g. killed when the runner runs out of
        // memory) sends no message. Without these the promise never settles, Node runs out of
        // work and the build exits with code 0. `close` rather than `exit`: `exit` can fire
        // before a message the worker sent just before exiting has been delivered, which
        // would fail a successful build.
        childProcess.on("error", reject);
        childProcess.on("close", (code, signal) => {
            reject(
                new Error(
                    `Build worker for ${pkg.packageJson.name} exited before reporting a result (code: ${code}, signal: ${signal}).`
                )
            );
        });
    });
};
