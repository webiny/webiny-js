import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { serializeError } from "serialize-error";
import { saveToCache } from "./saveToCache.js";

// This file runs in plain Node, without `tsx`. Loading `tsx` takes longer than building a
// small package. Node strips the types from a `webiny.config.ts` by itself.

const send = message => {
    return new Promise(resolve => process.send(message, resolve));
};

const fail = async error => {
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

const { buildOverrides, safeReplace, cache } = JSON.parse(process.argv[2]);

try {
    const configPath = getConfigPath();
    const configUrl = pathToFileURL(configPath);
    const { default: config } = await import(configUrl.href);

    await config.commands.build({ overrides: buildOverrides, safeReplace });

    // `dist` is complete here, so packages that depend on this one can start.
    await send({ type: "built" });

    saveToCache(cache);

    await send({ type: "done" });
    process.exit(0);
} catch (error) {
    await fail(error);
}
