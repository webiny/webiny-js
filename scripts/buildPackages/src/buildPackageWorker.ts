import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { serializeError } from "serialize-error";
import { PackageCache } from "./PackageCache.ts";

// Runs in plain Node, because loading `tsx` takes longer than building a small package.

type WorkerMessage = { type: "built" | "done" } | { type: "error"; error: unknown };

const send = (message: WorkerMessage) => {
    return new Promise(resolve => process.send!(message, resolve));
};

const fail = async (error: unknown) => {
    await send({ type: "error", error: serializeError(error) });
    process.exit(1);
};

process.on("uncaughtException", fail);

process.on("unhandledRejection", reason => {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    return fail(error);
});

const getConfigPath = () => {
    const jsPath = path.join(process.cwd(), "webiny.config.js");
    if (fs.existsSync(jsPath)) {
        return jsPath;
    }

    return path.join(process.cwd(), "webiny.config.ts");
};

const { buildOverrides, safeReplace, cachePaths } = JSON.parse(process.argv[2]);

try {
    const configPath = getConfigPath();
    const configUrl = pathToFileURL(configPath);
    const { default: webinyConfig } = await import(configUrl.href);

    await webinyConfig.commands.build({ overrides: buildOverrides, safeReplace });

    await send({ type: "built" });

    const cache = new PackageCache(cachePaths);
    await cache.save();

    await send({ type: "done" });
    process.exit(0);
} catch (error) {
    await fail(error);
}
