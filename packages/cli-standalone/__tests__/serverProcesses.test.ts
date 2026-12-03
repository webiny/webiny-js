import { describe, expect, it, vi } from "vitest";
import { createWatchServerPrefixer } from "~/features/serverProcesses.js";

/** Writes `text` through a fresh prefixer and returns the lines it pushed, plus the callback spies. */
async function run(text: string) {
    const onFailed = vi.fn();
    const onReady = vi.fn();
    const prefixer = createWatchServerPrefixer("api", { onFailed, onReady });

    const out: string[] = [];
    prefixer.on("data", chunk => out.push(chunk.toString()));
    prefixer.end(text);
    await new Promise(resolve => prefixer.on("end", resolve));

    return { lines: out.join("").split("\n").filter(Boolean), onFailed, onReady };
}

describe("createWatchServerPrefixer", () => {
    it("reports a server that failed to start, instead of dropping Node's line", async () => {
        const { lines, onFailed } = await run(
            [
                "Error: The standalone API is missing required configuration:",
                "  WEBINY_UPLOAD_SECRET is not set.",
                "Failed running '.serve.mjs'. Waiting for file changes before restarting..."
            ].join("\n") + "\n"
        );

        expect(onFailed).toHaveBeenCalledTimes(1);
        expect(lines).toEqual([
            "api: Error: The standalone API is missing required configuration:",
            "api:   WEBINY_UPLOAD_SECRET is not set.",
            "api: ✖ stopped. Fix the error above and save a file to restart it."
        ]);
    });

    it("still drops the rest of Node's --watch chatter", async () => {
        const { lines, onFailed } = await run(
            [
                "Restarting '.serve.mjs'",
                "Completed running '.serve.mjs'. Waiting for file changes before restarting...",
                "listening on http://localhost:3002"
            ].join("\n") + "\n"
        );

        expect(onFailed).not.toHaveBeenCalled();
        expect(lines).toEqual(["api: ✔ listening on http://localhost:3002"]);
    });
});
