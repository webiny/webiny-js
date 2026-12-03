import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { type StdioService } from "@webiny/cli-core/abstractions/index.js";
import { type UiService } from "@webiny/cli-core/abstractions/index.js";
import { WatchOutputGate } from "~/features/WatchOutputGate.js";
import { WatchStartup } from "~/features/WatchStartup.js";
import { WatchSummary } from "~/features/WatchSummary.js";

/**
 * A gate whose stdout, stderr and UI lines all land in one list, in the order they were written. With
 * `withSummary`, an `api` + `admin` summary reports into the same list.
 */
function createGate(options: { open?: boolean; withSummary?: boolean } = {}) {
    const lines: string[] = [];
    const stream = { write: (text: string) => lines.push(text.trimEnd()) };
    const stdio = {
        getStdout: () => stream,
        getStderr: () => stream
    } as any as StdioService.Interface;
    const ui = {
        warning: (text: string) => lines.push(text),
        success: (text: string) => lines.push(text),
        emptyLine: () => undefined,
        text: (text: string) => text && lines.push(text)
    } as any as UiService.Interface;

    let startup: WatchStartup | undefined;
    const gate = new WatchOutputGate(stdio, ui, {
        open: options.open,
        onActivity: () => startup?.noteOutput()
    });

    const summary = options.withSummary
        ? new WatchSummary(ui, Date.now(), () => startup?.noteProgress())
        : undefined;
    summary?.expect("api");
    summary?.expect("admin");

    startup = new WatchStartup(gate, summary);

    const print = (source: string, line: string) =>
        gate.sink(source, "stdout").write(`${source}: ${line}\n`);

    return { startup, summary, print, lines };
}

describe("WatchStartup", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("shows only the failed source's output, and keeps the other apps held back", () => {
        const { startup, print, lines } = createGate();
        startup.begin();

        print("admin", "[@tailwindcss/postcss] Setup compiler");
        print("api", "Error: Cannot find module './broken.js'");
        print("admin", "building...");

        startup.fail("api");
        print("api", "✖ stopped. Fix the error above and save a file to restart it.");
        print("admin", "compiled in 2.1s");

        expect(lines).toEqual([
            "Reported while starting up:",
            "api: Error: Cannot find module './broken.js'",
            "api: ✖ stopped. Fix the error above and save a file to restart it."
        ]);
    });

    it("after a failure, releases the rest once they go quiet, without their chatter", () => {
        const { startup, print, lines } = createGate();
        startup.begin();

        print("admin", "building...");
        print("api", "Error: boom");
        startup.fail("api");
        print("admin", "compiled in 2.1s");
        lines.length = 0;

        vi.advanceTimersByTime(30_000);
        print("admin", "rebuilt in 0.3s");

        expect(lines).toEqual(["admin: rebuilt in 0.3s"]);
    });

    it("replays everything when the apps go quiet and nothing said why", () => {
        const { startup, print, lines } = createGate();
        startup.begin();

        print("admin", "building...");
        print("api", "loading config");

        vi.advanceTimersByTime(29_999);
        expect(lines).toEqual([]);

        vi.advanceTimersByTime(1);
        expect(lines).toEqual([
            "Reported while starting up:",
            "admin: building...",
            "api: loading config"
        ]);
    });

    it("does not count a build that keeps printing as stuck", () => {
        const { startup, print, lines } = createGate();
        startup.begin();

        for (let second = 0; second < 120; second += 10) {
            print("admin", `still building (${second}s)`);
            vi.advanceTimersByTime(10_000);
        }

        expect(lines).toEqual([]);
    });

    it("still gives up after the overall limit, even while output keeps arriving", () => {
        const { startup, print, lines } = createGate();
        startup.begin();

        for (let second = 0; second < 180; second += 10) {
            print("admin", "still building");
            vi.advanceTimersByTime(10_000);
        }

        expect(lines[0]).toBe("Reported while starting up:");
    });

    it("with the gate open from the start, still prints the summary after 30s", () => {
        const { startup, summary, lines } = createGate({ open: true, withSummary: true });
        startup.begin();

        vi.advanceTimersByTime(20_000);
        summary!.reportUrl("api", "http://localhost:3002");
        summary!.reportUrl("admin", "http://localhost:3001");

        // Neither app prints a ready line, so the summary waits for the ready fallback, which has to
        // survive the 30s mark.
        vi.advanceTimersByTime(15_000);

        expect(lines.some(line => line.startsWith("Ready in"))).toBe(true);
    });

    it("does not print the summary under a failure that came after the URLs", () => {
        const { startup, summary, print, lines } = createGate({ withSummary: true });
        startup.begin();

        summary!.reportUrl("api", "http://localhost:3002");
        summary!.reportUrl("admin", "http://localhost:3001");
        print("admin", "Error: admin watcher crashed");
        startup.fail("admin");

        vi.advanceTimersByTime(15_000);

        expect(lines.some(line => line.startsWith("Ready in"))).toBe(false);
    });
});
