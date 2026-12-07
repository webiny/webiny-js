import { open } from "node:fs/promises";
import { rm } from "node:fs/promises";
import { stat } from "node:fs/promises";
import { Result } from "@webiny/feature/api";
import { ProfileLock as Abstraction } from "./abstractions.js";
import { CtlHome } from "~/features/home/abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { ProfileLockedError } from "~/domain/errors.js";

const RETRY_MS = 100;
const MAX_ATTEMPTS = 300;
// A lock older than this was left by a process that died mid-refresh.
const STALE_MS = 60_000;

function isAlreadyExists(error: unknown): boolean {
    return error instanceof Error && "code" in error && error.code === "EEXIST";
}

/** A lock file created with `O_EXCL`: whoever creates it holds the lock. */
class FileProfileLock implements Abstraction.Interface {
    constructor(
        private home: CtlHome.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async withLock<T>(profile: string, work: () => Promise<T>) {
        await this.home.ensure();
        const path = this.home.lockFile(profile);

        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            const acquired = await this.tryAcquire(path);
            if (acquired) {
                try {
                    return Result.ok(await work());
                } finally {
                    await rm(path, { force: true });
                }
            }
            await this.runtime.sleep(RETRY_MS);
        }
        return Result.fail(new ProfileLockedError(profile));
    }

    private async tryAcquire(path: string): Promise<boolean> {
        if (await this.createExclusive(path)) {
            return true;
        }
        if (await this.isStale(path)) {
            await this.removeStale(path);
        }
        return false;
    }

    /*
     * Deleting a stale lock by its path right after seeing it stale could delete a fresh lock that
     * another waiter created there in between, after removing the same stale one. So removing goes
     * through a guard file only one waiter holds at a time, and the lock is checked again under it:
     * a lock is only ever created after the old one is gone, so a lock still stale under the guard
     * is the one to remove.
     */
    private async removeStale(path: string): Promise<void> {
        const guard = `${path}.reclaim`;
        if (!(await this.createExclusive(guard))) {
            // Another waiter is removing it. A guard this old was left by one that died.
            if (await this.isStale(guard)) {
                await rm(guard, { force: true });
            }
            return;
        }
        try {
            if (await this.isStale(path)) {
                await rm(path, { force: true });
            }
        } finally {
            await rm(guard, { force: true });
        }
    }

    private async createExclusive(path: string): Promise<boolean> {
        try {
            const handle = await open(path, "wx", 0o600);
            await handle.writeFile(String(process.pid));
            await handle.close();
            return true;
        } catch (error) {
            if (!isAlreadyExists(error)) {
                throw error;
            }
            return false;
        }
    }

    private async isStale(path: string): Promise<boolean> {
        const info = await stat(path).catch(() => null);
        return info !== null && this.runtime.now() - info.mtimeMs > STALE_MS;
    }
}

export const ProfileLock = Abstraction.createImplementation({
    implementation: FileProfileLock,
    dependencies: [CtlHome, CtlRuntime]
});
