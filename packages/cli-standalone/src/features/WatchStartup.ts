import { type WatchOutputGate } from "./WatchOutputGate.js";
import { type WatchSummary } from "./WatchSummary.js";

/**
 * How long the apps can go without printing anything, while they are not all up yet, before startup
 * counts as stuck and the held-back output is shown. A healthy build keeps printing, so this only trips
 * on a failure nothing reported, which would otherwise leave the terminal silent until
 * `STARTUP_TIMEOUT`.
 */
const IDLE_TIMEOUT = 30 * 1000;

/**
 * The last resort: how long to hold startup output back at all, even if the apps keep printing.
 * Generous, because the first build compiles every package in the app.
 */
const STARTUP_TIMEOUT = 180 * 1000;

/**
 * How long the apps have to stay quiet, after they all report being up, before the summary is printed.
 * Reporting "up" and going quiet aren't the same moment: the api logs a little more after it starts
 * listening, and the last package build can land after that. Without this, those stragglers print
 * underneath the summary, which is exactly what the summary exists to avoid.
 */
const QUIET_PERIOD = 750;

/**
 * Fallback for when the apps report their URLs but never say they finished starting — a tool changing
 * the wording of its ready line shouldn't mean output stays buffered until `STARTUP_TIMEOUT`.
 */
const READY_TIMEOUT = 15 * 1000;

/**
 * Decides when the startup phase is over, and releases the gate and the summary when it is.
 *
 * The gate knows what to replay and the summary knows what each app reported, but neither knows *when*
 * to act, and answering that means three interacting timers over shared mutable state. That belongs in
 * one object rather than a handful of closures in the command handler.
 *
 * The command feeds it two events — output was held back, and an app reported something — and the
 * name of any source that failed.
 */
export class WatchStartup {
    private quietTimer: NodeJS.Timeout | undefined;
    private readyTimer: NodeJS.Timeout | undefined;
    private startupTimer: NodeJS.Timeout | undefined;
    private idleTimer: NodeJS.Timeout | undefined;
    private released = false;

    constructor(
        private gate: WatchOutputGate,
        private summary: WatchSummary | undefined
    ) {}

    /** Start waiting. Arms the time limits on the whole startup phase. */
    begin() {
        this.startupTimer = setTimeout(() => this.abandon(), STARTUP_TIMEOUT);
        this.startupTimer.unref();

        // Only held-back lines reset the idle timer. With the gate open from the start (`--verbose`, a
        // single app) nothing would, and it would fire 30s in however busy the apps are.
        if (this.gate.isHolding) {
            this.waitForIdle();
        }
    }

    /** A line was held back. Startup isn't finished while output is still arriving. */
    noteOutput() {
        this.waitForIdle();
        this.waitForQuiet();
    }

    /** An app reported a URL, or that it finished starting. */
    noteProgress() {
        if (this.released) {
            return;
        }

        if (this.summary?.isSettled) {
            this.waitForQuiet();
            return;
        }

        if (this.summary?.hasAllUrls && !this.readyTimer) {
            this.readyTimer = setTimeout(() => this.release(), READY_TIMEOUT);
            this.readyTimer.unref();
        }
    }

    /**
     * One source failed: a server reported a failed start, or a watcher exited. Show that source's
     * output, and keep holding the others back. Their startup chatter would only bury the error.
     *
     * Stops a pending summary: without this, a ready or quiet timer armed before the failure would
     * print "Ready" right under the error. Deliberately does not mark the phase released, same as
     * `abandon()`. The idle timeout opens the gate for the rest once they go quiet, and if the failed
     * app comes back up and reports in again, the summary still prints.
     */
    fail(source: string) {
        clearTimeout(this.quietTimer);
        clearTimeout(this.readyTimer);
        this.readyTimer = undefined;
        this.gate.openSource(source);
    }

    /**
     * Startup ran long, or went quiet without all the apps coming up. Stop holding output back so the
     * reason is on screen. The gate decides how much to replay.
     *
     * Deliberately does not mark the phase released, and leaves the ready and quiet timers running:
     * if the apps do come up after this, the summary is still worth printing. This only stops holding
     * output back.
     */
    abandon() {
        clearTimeout(this.startupTimer);
        clearTimeout(this.idleTimer);
        this.gate.open({ replayAll: true });
    }

    /** Nothing is waiting on these timers any more. */
    dispose() {
        this.clearTimers();
    }

    /** The apps went quiet without all coming up. */
    private waitForIdle() {
        if (this.released) {
            return;
        }

        clearTimeout(this.idleTimer);
        this.idleTimer = setTimeout(() => this.abandon(), IDLE_TIMEOUT);
        this.idleTimer.unref();
    }

    private waitForQuiet() {
        if (this.released || !this.summary?.isSettled) {
            return;
        }

        clearTimeout(this.quietTimer);
        this.quietTimer = setTimeout(() => this.release(), QUIET_PERIOD);
        this.quietTimer.unref();
    }

    private release() {
        if (this.released) {
            return;
        }

        this.released = true;
        this.clearTimers();

        // Both are idempotent, so the failure paths above can call into them too.
        this.gate.open();
        this.summary?.print();
    }

    private clearTimers() {
        clearTimeout(this.quietTimer);
        clearTimeout(this.readyTimer);
        clearTimeout(this.startupTimer);
        clearTimeout(this.idleTimer);
    }
}
