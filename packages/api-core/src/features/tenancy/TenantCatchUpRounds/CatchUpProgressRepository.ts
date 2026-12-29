import { Result } from "@webiny/feature/api";
import { CatchUpKeys } from "~/domain/tenancy/CatchUpKeys.js";
import { CatchUpProgress } from "~/domain/tenancy/CatchUpProgress.js";
import type { CatchUpProgressData } from "~/domain/tenancy/CatchUpProgress.js";
import { CatchUpWait } from "~/domain/tenancy/CatchUpWait.js";
import type { CatchUpWaitData } from "~/domain/tenancy/CatchUpWait.js";
import type { IKeyValueRecord } from "~/features/keyValueStore/abstractions.js";
import { GlobalKeyValueStore } from "~/features/keyValueStore/abstractions.js";
import { KeyNotFoundError } from "~/features/keyValueStore/errors.js";
import { KeyValueConditionFailedError } from "~/features/keyValueStore/errors.js";
import { CatchUpProgressRepository as Abstraction } from "./abstractions.js";
import { CatchUpProgressPersistenceError } from "./errors.js";

/* In case they're never deleted, because the move was given up. */
const WAIT_KEPT_FOR_MS = 90 * 24 * 60 * 60_000;
const WAITS_PER_PAGE = 1000;

type AsyncResult<T> = Promise<Result<T, Abstraction.Error>>;

class CatchUpProgressRepositoryImpl implements Abstraction.Interface {
    public constructor(private readonly store: GlobalKeyValueStore.Interface) {}

    public async get(tenantId: string): AsyncResult<CatchUpProgress | null> {
        const copyId = await this.read<string>(CatchUpKeys.current(tenantId));
        if (copyId.isFail()) {
            return Result.fail(copyId.error);
        }
        if (!copyId.value) {
            return Result.ok(null);
        }
        const data = await this.read<CatchUpProgressData>(CatchUpKeys.progress(copyId.value));
        return data.map(data => data && CatchUpProgress.fromStored(data));
    }

    public async begin(tenantId: string, progress: CatchUpProgress): AsyncResult<void> {
        const { copyId } = progress;
        const saved = await this.store.set(CatchUpKeys.progress(copyId), progress.toData());
        if (saved.isFail()) {
            return this.fail(saved.error);
        }
        const named = await this.store.set(CatchUpKeys.current(tenantId), copyId);
        return named.isOk() ? Result.ok() : this.fail(named.error);
    }

    public async save(progress: CatchUpProgress): AsyncResult<void> {
        const key = CatchUpKeys.progress(progress.copyId);
        const condition = { exists: true };
        const saved = await this.store.set(key, progress.toData(), { condition });
        return saved.isOk() ? Result.ok() : this.fail(saved.error);
    }

    public async getWait(
        progress: CatchUpProgress,
        workId: string
    ): AsyncResult<CatchUpWait | null> {
        const data = await this.read<CatchUpWaitData>(CatchUpKeys.wait(progress.copyId, workId));
        return data.map(data => data && CatchUpWait.fromStored(data));
    }

    public async saveWait(
        { copyId }: CatchUpProgress,
        workId: string,
        wait: CatchUpWait
    ): AsyncResult<void> {
        const saved = await this.store.set(CatchUpKeys.wait(copyId, workId), wait.toData(), {
            collection: CatchUpKeys.waits(copyId),
            expiresAt: new Date(Date.now() + WAIT_KEPT_FOR_MS)
        });
        return saved.isOk() ? Result.ok() : this.fail(saved.error);
    }

    public async countWaiting(progress: CatchUpProgress): AsyncResult<number> {
        let count = 0;
        const counted = await this.visitWaits(progress.copyId, async items => {
            const waits = items.map(({ value }) => CatchUpWait.fromStored(value));
            count += waits.filter(({ since }) => !progress.hasCarriedOver(since)).length;
            return Result.ok();
        });
        return counted.map(() => count);
    }

    public async forget(tenantId: string, { copyId }: CatchUpProgress): AsyncResult<void> {
        const forgotten = await this.forgetWaits(copyId);
        if (forgotten.isFail()) {
            return forgotten;
        }
        // After the waits, so that a call that failed halfway can be repeated.
        const deleted = await this.store.delete(CatchUpKeys.progress(copyId));
        if (deleted.isFail()) {
            return this.fail(deleted.error);
        }
        const condition = { equals: copyId };
        const ended = await this.store.delete(CatchUpKeys.current(tenantId), { condition });
        // Otherwise a later move has begun, or an earlier call got this far.
        const isEnded = ended.isOk() || ended.error instanceof KeyValueConditionFailedError;
        return isEnded ? Result.ok() : this.fail(ended.error);
    }

    private forgetWaits(copyId: string): AsyncResult<void> {
        return this.visitWaits(copyId, async items => {
            for (const { key } of items) {
                const deleted = await this.store.delete(key);
                if (deleted.isFail()) {
                    return this.fail(deleted.error);
                }
            }
            return Result.ok();
        });
    }

    private async visitWaits(
        copyId: string,
        visitPage: (items: IKeyValueRecord<CatchUpWaitData>[]) => AsyncResult<void>
    ): AsyncResult<void> {
        let cursor: string | undefined;
        do {
            const page = await this.store.list<CatchUpWaitData>({
                collection: CatchUpKeys.waits(copyId),
                limit: WAITS_PER_PAGE,
                cursor
            });
            if (page.isFail()) {
                return this.fail(page.error);
            }
            const visited = await visitPage(page.value.items);
            if (visited.isFail()) {
                return visited;
            }
            cursor = page.value.cursor ?? undefined;
        } while (cursor);
        return Result.ok();
    }

    private async read<T>(key: string): AsyncResult<T | null> {
        const found = await this.store.get<T>(key);
        if (found.isOk()) {
            return Result.ok(found.value);
        }
        return found.error instanceof KeyNotFoundError ? Result.ok(null) : this.fail(found.error);
    }

    private fail(error: Error): Result<never, Abstraction.Error> {
        return Result.fail(new CatchUpProgressPersistenceError(error));
    }
}

export const CatchUpProgressRepository = Abstraction.createImplementation({
    implementation: CatchUpProgressRepositoryImpl,
    dependencies: [GlobalKeyValueStore]
});
