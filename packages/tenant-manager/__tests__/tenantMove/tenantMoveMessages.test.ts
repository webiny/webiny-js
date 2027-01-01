import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { WebsocketServiceError } from "@webiny/api-core/features/websockets/index.js";
import { Result } from "@webiny/feature/api";
import { TenantCopyTargetInUseError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { MoveHarness } from "./MoveHarness.js";
import { TENANT } from "./MoveHarness.js";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const STARTED = "root: tenantManager.tenantMove.started";
const CHANGED = "root: tenantManager.tenantMove.changed";
const PROGRESSED = "root: tenantManager.tenantMove.progressed";
const SYNC_CHANGED = `${TENANT}: tenantManager.dataSync.changed`;

describe("Tenant manager: what a move tells open pages", () => {
    let harness: MoveHarness;

    const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);
    /* What was sent since the last time. */
    const takeMessages = () => harness.messages.splice(0);
    const startMove = async () => {
        const { id } = (await harness.start()).value;
        takeMessages();
        return id;
    };
    /* By the part of the move before which it was sent. */
    const collectByPart = (parts: string[]) => {
        const byPart: Record<string, string[]> = {};
        for (const part of parts) {
            const before = harness.before[part];
            harness.before[part] = async () => {
                byPart[part] = takeMessages();
                await before?.();
            };
        }
        return byPart;
    };

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        harness = new MoveHarness();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("tells root's pages to look for a new move, and the tenant's nothing", async () => {
        await harness.start();
        expect(takeMessages()).toEqual([STARTED]);
    });

    it("tells root about every step, and the tenant only from the switch on", async () => {
        await startMove();
        const parts = ["copy 1", "verify", "access", "change record", "round"];
        const byPart = collectByPart(parts);

        await harness.runToEnd();

        // No time passes, so none of it is about progress only.
        expect(byPart).toEqual({
            // Still at its first step, where it started.
            "copy 1": [],
            verify: [CHANGED, CHANGED],
            access: [CHANGED],
            "change record": [CHANGED],
            // The switch, and the step after it.
            round: [CHANGED, SYNC_CHANGED, CHANGED]
        });
        // The round and the move have ended, and with them the sync.
        expect(takeMessages()).toEqual([CHANGED, CHANGED, SYNC_CHANGED]);
    });

    it("tells root about each round, and the tenant once its changes have arrived", async () => {
        harness.rounds = ["waiting", "waiting"];
        await startMove();
        // The first run ends with the switch.
        await harness.run();
        takeMessages();

        pass(30 * SECOND);
        await harness.run();
        expect(takeMessages()).toEqual([CHANGED, SYNC_CHANGED]);

        pass(30 * SECOND);
        await harness.run();
        expect(new Set(takeMessages())).toEqual(new Set([CHANGED]));

        pass(30 * SECOND);
        await harness.run();
        // For the tenant it was over already.
        expect(new Set(takeMessages())).toEqual(new Set([CHANGED]));
        expect((await harness.describe()).status).toBe("finished");
    });

    it("tells root about progress within a step every 2 seconds at most, and about the next step at once", async () => {
        await startMove();
        const sentAfter = async (ms: number) => {
            pass(ms);
            await harness.run(undefined, () => true);
            return takeMessages();
        };
        // Each run does one part. The first two are both of the step that the move starts with.
        expect(await sentAfter(1999)).toEqual([]);
        expect(await sentAfter(1)).toEqual([PROGRESSED]);
        // The next step doesn't wait.
        expect(await sentAfter(0)).toEqual([CHANGED]);
    });

    it("tells the tenant that the sync failed, and that it goes on", async () => {
        harness.broken.add("round");
        const id = await startMove();
        while ((await harness.run()).isOk()) {
            takeMessages();
        }
        expect(takeMessages()).toEqual([CHANGED, SYNC_CHANGED]);

        harness.broken.clear();
        pass(MINUTE);
        await harness.retry(id);
        // Pages that no longer follow the failed move have to look again.
        expect(takeMessages()).toEqual([STARTED, SYNC_CHANGED]);
    });

    it("tells only root when a move fails or is canceled before the switch", async () => {
        harness.refusal = new TenantCopyTargetInUseError("pg", "acme");
        await startMove();
        await harness.run();
        expect(new Set(takeMessages())).toEqual(new Set([CHANGED]));

        harness.refusal = null;
        const { id } = (await harness.start()).value;
        expect(takeMessages()).toEqual([STARTED]);
        await harness.cancel(id);
        expect(takeMessages()).toEqual([CHANGED]);
    });

    it("tells root when the task of a new move couldn't be started", async () => {
        harness.broken.add("start task");
        await harness.start();
        expect(takeMessages()).toEqual([STARTED, CHANGED]);
    });

    it.each([
        ["fails", async () => Result.fail(new WebsocketServiceError(new Error("No connection.")))],
        ["throws", async () => Promise.reject(new Error("No connection."))]
    ])("moves the tenant when sending every message %s", async (_, send) => {
        harness.send = send;
        harness.rounds = ["waiting"];
        await startMove();

        await harness.runToEnd();

        expect(await harness.describe()).toMatchObject({ status: "finished", error: null });
        expect(harness.messages).toContain(SYNC_CHANGED);
    });

    it("doesn't wait during the move for messages that take long, and only 5 seconds after", async () => {
        await startMove();
        let finishSending = () => {};
        const sent = new Promise<void>(resolve => (finishSending = resolve));
        harness.send = () => sent.then(() => Result.ok());
        vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
        let hasEnded = false;

        const run = harness.run().then(() => (hasEnded = true));
        while (!vi.getTimerCount()) {
            await new Promise(resolve => setImmediate(resolve));
        }
        // This run's work is done and saved.
        expect((await harness.describe()).switchedOn).not.toBeNull();
        await vi.advanceTimersByTimeAsync(4999);
        expect(hasEnded).toBe(false);
        await vi.advanceTimersByTimeAsync(1);
        await run;

        // Without a wait once everything is sent.
        finishSending();
        await vi.advanceTimersByTimeAsync(0);
        expect(vi.getTimerCount()).toBe(0);
    });
});
