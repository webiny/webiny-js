import "tsx/esm";
import path from "path";
import { serializeError } from "serialize-error";
import { pathToFileURL } from "url";
import { saveToCache } from "./saveToCache";

const sendError = (err: Error) => {
    const response = {
        type: "error",
        error: serializeError(err)
    };

    process.send!(response);
};

const send = (type: "built" | "done") => {
    process.send!({ type });
};

process.on("uncaughtException", err => {
    sendError(err);
});

process.on("unhandledRejection", reason => {
    const err = reason instanceof Error ? reason : new Error(String(reason));
    sendError(err);
});

const { buildOverrides, safeReplace, cache } = JSON.parse(process.argv[2]);
const webinyConfigPath = pathToFileURL(path.join(process.cwd(), "webiny.config.js")).href;

try {
    const { default: webinyConfigTs } = await import(webinyConfigPath);

    await webinyConfigTs.commands.build({ overrides: buildOverrides, safeReplace });

    // `dist` is complete here, so packages that depend on this one can start.
    send("built");

    saveToCache(cache);

    send("done");
} catch (ex) {
    sendError(ex);
}
