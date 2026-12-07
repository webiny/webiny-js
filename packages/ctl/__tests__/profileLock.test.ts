import path from "node:path";
import { mkdir } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { utimes } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createCtlContainer } from "~/createCtlContainer.js";
import { ProfileLock } from "~/features/locking/abstractions.js";
import { TestCtl } from "./fixtures/TestCtl.js";

describe("ProfileLock", () => {
    let ctl: TestCtl;

    beforeEach(async () => {
        ctl = new TestCtl();
        await ctl.setup();
    });

    afterEach(async () => {
        await ctl.cleanup();
    });

    function createLock(): ProfileLock.Interface {
        const runtime = {
            ...ctl.runtime(),
            // Real (short) waits, so the waiters interleave.
            sleep: () => new Promise<void>(resolve => setTimeout(resolve, 1))
        };
        return createCtlContainer(runtime).resolve(ProfileLock);
    }

    async function leaveStaleLock(profile: string): Promise<void> {
        const locks = path.join(ctl.ctlHome, "locks");
        await mkdir(locks, { recursive: true });
        const file = path.join(locks, `${profile}.lock`);
        await writeFile(file, "12345");
        const longAgo = new Date(Date.now() - 10 * 60_000);
        await utimes(file, longAgo, longAgo);
    }

    it("takes over a lock left behind by a process that died, one waiter at a time", async () => {
        let holders = 0;
        let mostHolders = 0;
        const work = async () => {
            holders++;
            mostHolders = Math.max(mostHolders, holders);
            await new Promise(resolve => setTimeout(resolve, 5));
            holders--;
        };

        // The race is about timing, so it's tried a number of times.
        for (let round = 0; round < 20; round++) {
            await leaveStaleLock("staging");

            // Several waiters see the same stale lock, arriving a little apart.
            const results = await Promise.all(
                Array.from({ length: 8 }, async (_, index) => {
                    await new Promise(resolve => setTimeout(resolve, index % 3));
                    return createLock().withLock("staging", work);
                })
            );

            expect(results.every(result => result.isOk())).toBe(true);
            // Nothing is left behind: no lock, no guard.
            expect(await readdir(path.join(ctl.ctlHome, "locks"))).toEqual([]);
        }
        expect(mostHolders).toBe(1);
    });
});
