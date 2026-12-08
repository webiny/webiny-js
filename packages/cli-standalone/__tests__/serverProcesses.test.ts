import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createWatchServerPrefixer } from "~/features/serverProcesses.js";

/** Writes `lines` through a fresh prefixer and returns the lines it pushed, plus the callback spy. */
async function run(lines: string[]) {
    const onFailed = vi.fn();
    const prefixer = createWatchServerPrefixer("api", { onFailed });

    const out: string[] = [];
    prefixer.on("data", chunk => {
        const text = chunk.toString();
        out.push(text);
    });

    const input = `${lines.join("\n")}\n`;
    prefixer.end(input);
    await new Promise(resolve => prefixer.on("end", resolve));

    const pushed = out.join("").split("\n");
    return { lines: pushed.filter(Boolean), onFailed };
}

describe("createWatchServerPrefixer", () => {
    // What the api runner writes to stderr when the server can't start.
    it("reports a server that failed to start after its error", async () => {
        const { lines, onFailed } = await run([
            "Error: The standalone API is missing required configuration:",
            "  WEBINY_UPLOAD_SECRET is not set.",
            "server failed to start"
        ]);

        expect(onFailed).toHaveBeenCalledTimes(1);
        expect(lines).toEqual([
            "api: Error: The standalone API is missing required configuration:",
            "api:   WEBINY_UPLOAD_SECRET is not set.",
            "api: ✖ stopped. Fix the error above and save a file to restart it."
        ]);
    });

    // What Node's `--watch` and the runner write to stdout.
    it("drops Node's --watch chatter, including its failure line", async () => {
        const { lines, onFailed } = await run([
            "Restarting '.serve.mjs'",
            "Failed running '.serve.mjs'. Waiting for file changes before restarting...",
            "Completed running '.serve.mjs'. Waiting for file changes before restarting...",
            "listening on http://localhost:3002"
        ]);

        expect(onFailed).not.toHaveBeenCalled();
        expect(lines).toEqual(["api: ✔ listening on http://localhost:3002"]);
    });
});
