import type { Result } from "@webiny/feature/api";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueConditionFailedError } from "@webiny/api-core/features/keyValueStore/index.js";
import { TaskClaim } from "~/domain/TaskClaim.js";
import { TaskClaimHolder } from "~/domain/TaskClaimHolder.js";
import { TaskClaimKeys } from "~/domain/TaskClaimKeys.js";
import { ProcessOwner } from "@webiny/api-kernel-core";

const expiresIn = (ttlMs: number): Date => {
    const expiresAtMs = Date.now() + ttlMs;
    return new Date(expiresAtMs);
};

/*
 * A write whose condition does not hold means someone else holds the claim. That is an answer, not
 * a failure, so it becomes `false`.
 */
const toHeld = (result: Result<void, GlobalKeyValueStore.Error>): boolean => {
    if (result.isOk()) {
        return true;
    }
    if (result.error instanceof KeyValueConditionFailedError) {
        return false;
    }
    throw result.error;
};

/**
 * A claim is a global key-value record whose value names the owning process. The store's conditional
 * writes do the checking, so two processes racing for a task cannot both get it.
 */
class KeyValueTaskClaimImpl implements TaskClaim.Interface {
    public constructor(
        private readonly store: GlobalKeyValueStore.Interface,
        private readonly owner: ProcessOwner.Interface
    ) {}

    public take(target: TaskClaim.Target, ttlMs: number): Promise<boolean> {
        return this.write(target, { from: null, to: this.idle, ttlMs });
    }

    public async startRun(run: TaskClaim.Run, ttlMs: number): Promise<boolean> {
        const to = this.running(run);
        // Later iterations find the claim already theirs; only the first can have to take it.
        const held = await this.write(run, { from: this.idle, to, ttlMs });
        return held || this.write(run, { from: null, to, ttlMs });
    }

    public keepRun(run: TaskClaim.Run, ttlMs: number): Promise<boolean> {
        return this.write(run, { from: this.running(run), to: this.running(run), ttlMs });
    }

    public endRun(run: TaskClaim.Run, ttlMs: number): Promise<boolean> {
        return this.write(run, { from: this.running(run), to: this.idle, ttlMs });
    }

    public async release(target: TaskClaim.Target | TaskClaim.Run): Promise<void> {
        const holder = "storage" in target ? this.running(target) : this.idle;
        const key = TaskClaimKeys.claim(target.tenant, target.taskId);
        const result = await this.store.delete(key, {
            scope: TaskClaimKeys.SCOPE,
            condition: { equals: holder.toString() }
        });
        // Already gone or held by someone else: either way, nothing of ours is left to release.
        toHeld(result);
    }

    private get idle(): TaskClaimHolder {
        return TaskClaimHolder.idle(this.owner.id);
    }

    private running({ storage }: TaskClaim.Run): TaskClaimHolder {
        return TaskClaimHolder.running(this.owner.id, storage);
    }

    /* `from` is who must hold it, or `null` for nobody. */
    private async write(
        { tenant, taskId }: TaskClaim.Target,
        change: { from: TaskClaimHolder | null; to: TaskClaimHolder; ttlMs: number }
    ): Promise<boolean> {
        const { from, to, ttlMs } = change;
        const result = await this.store.set(TaskClaimKeys.claim(tenant, taskId), to.toString(), {
            scope: TaskClaimKeys.SCOPE,
            // Without one, the claim isn't in the list.
            collection: to.isRunning() ? TaskClaimKeys.running(tenant) : undefined,
            expiresAt: expiresIn(ttlMs),
            condition: from ? { equals: from.toString() } : { exists: false }
        });
        return toHeld(result);
    }
}

export const KeyValueTaskClaim = TaskClaim.createImplementation({
    implementation: KeyValueTaskClaimImpl,
    dependencies: [GlobalKeyValueStore, ProcessOwner]
});
