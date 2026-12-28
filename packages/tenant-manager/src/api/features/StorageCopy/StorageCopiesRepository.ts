import { Result } from "@webiny/feature/api";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyNotFoundError } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueConditionFailedError } from "@webiny/api-core/features/keyValueStore/index.js";
import { StorageCopyPersistenceError } from "~/api/domain/errors.js";
import { StorageCopy } from "~/api/domain/StorageCopy.js";
import type { StorageCopyRecord } from "~/shared/StorageCopyRecord.js";
import { StorageCopyKeys } from "~/api/domain/StorageCopyKeys.js";
import { StorageCopyPlace } from "~/api/domain/StorageCopyPlace.js";
import type { StorageCopyPlaceDto } from "~/api/domain/StorageCopyPlace.js";
import { StorageCopyTurn } from "~/api/domain/StorageCopyTurn.js";
import { StorageCopiesRepository as Abstraction } from "./abstractions.js";

/* Nothing deletes a place, so it has to expire. */
const PLACE_KEPT_FOR_MS = 7 * 24 * 60 * 60_000;
const CONCURRENT_READS = 10;
const READS_OF_LATEST = 2;
const TURNS_PER_PAGE = 1000;

interface SavedPlace {
    savedOn: string;
    place: StorageCopyPlaceDto | null;
}

type AsyncResult<T> = Promise<Result<T, Abstraction.Error>>;

class StorageCopiesRepositoryImpl implements Abstraction.Interface {
    public constructor(private readonly store: GlobalKeyValueStore.Interface) {}

    public async getLatest(tenantId: string): AsyncResult<StorageCopy | null> {
        for (let attempt = 1; attempt <= READS_OF_LATEST; attempt++) {
            const turn = await this.get<string>(StorageCopyKeys.turn(tenantId));
            if (turn.isFail()) {
                return Result.fail(turn.error);
            }
            if (turn.value === null) {
                return Result.ok(null);
            }
            const copy = await this.readCopy(turn.value);
            if (copy.isFail() || copy.value) {
                return copy;
            }
            // The copy was replaced between the two reads, or this read is a moment behind.
        }
        const error = new Error("The copy has just been started or replaced. Try again.");
        return Result.fail(new StorageCopyPersistenceError(error));
    }

    public async listLatest(tenantIds: string[]): AsyncResult<StorageCopy[]> {
        if (tenantIds.length <= CONCURRENT_READS) {
            // Cheaper than all turns, whose number grows with every tenant that is copied.
            return this.readInBatches(tenantIds, tenantId => this.getLatest(tenantId));
        }
        const turns = await this.listTurns();
        if (turns.isFail()) {
            return Result.fail(turns.error);
        }
        const copied = tenantIds.filter(tenantId =>
            turns.value.has(StorageCopyKeys.turn(tenantId))
        );
        return this.readInBatches(copied, async tenantId => {
            const copy = await this.readCopy(turns.value.get(StorageCopyKeys.turn(tenantId))!);
            // The copy was replaced or forgotten after the turns were listed.
            return copy.isOk() && !copy.value ? this.getLatest(tenantId) : copy;
        });
    }

    public async start(copy: StorageCopy, previous: StorageCopy | null): AsyncResult<boolean> {
        // Before the turn, which must never name a copy that doesn't exist.
        const saved = await this.saveRecord(copy);
        if (saved.isFail()) {
            return Result.fail(saved.error);
        }
        const started = await this.changeTurn(copy.tenantId, previous?.turn ?? null, copy.turn);
        if (started.isFail()) {
            return started;
        }
        const obsoleteId = started.value ? previous?.id : copy.id;
        if (obsoleteId) {
            // Nothing refers to it any more, so it does no harm if this fails.
            await this.store.delete(StorageCopyKeys.copy(obsoleteId));
        }
        return started;
    }

    public isStillRunning(copy: StorageCopy): AsyncResult<boolean> {
        // A write that changes nothing: unlike a read, it always sees the latest value.
        const turn = StorageCopyTurn.copying(copy.id);
        return this.changeTurn(copy.tenantId, turn, turn);
    }

    public async getPlace(copy: StorageCopy): AsyncResult<StorageCopyPlace> {
        const saved = await this.get<SavedPlace>(StorageCopyKeys.place(copy.id));
        return saved.map(saved => StorageCopyPlace.fromStored(saved?.place ?? null));
    }

    public async savePlace(copy: StorageCopy, place: StorageCopyPlace): AsyncResult<true> {
        const saved: SavedPlace = { savedOn: new Date().toISOString(), place: place.toDto() };
        const written = await this.store.set(StorageCopyKeys.place(copy.id), saved, {
            expiresAt: new Date(Date.now() + PLACE_KEPT_FOR_MS)
        });
        return written.isOk() ? Result.ok(true) : this.fail(written.error);
    }

    public async finish(copy: StorageCopy): AsyncResult<boolean> {
        const running = StorageCopyTurn.copying(copy.id);
        // First, so a verified copy can't be changed by a run of its task that was believed dead.
        const ended = await this.changeTurn(copy.tenantId, running, copy.turn);
        if (ended.isFail() || !ended.value) {
            return ended;
        }
        // Its place is kept: a status read that still gets the old record needs to know when it was saved.
        const saved = await this.saveRecord(copy);
        return saved.isOk() ? Result.ok(true) : Result.fail(saved.error);
    }

    public startSwitch(copy: StorageCopy): AsyncResult<boolean> {
        const switching = StorageCopyTurn.switching(copy.id, new Date());
        return this.changeTurn(copy.tenantId, copy.turn, switching);
    }

    public saveSwitched(copy: StorageCopy): AsyncResult<true> {
        return this.saveRecord(copy);
    }

    public async forgetTenant(tenantId: string): AsyncResult<true> {
        const turnKey = StorageCopyKeys.turn(tenantId);
        const turn = await this.get<string>(turnKey);
        if (turn.isFail()) {
            return Result.fail(turn.error);
        }
        const deleted = await this.store.delete(turnKey);
        if (deleted.isFail()) {
            return this.fail(deleted.error);
        }
        if (turn.value !== null) {
            const { copyId } = StorageCopyTurn.parse(turn.value);
            await this.store.delete(StorageCopyKeys.copy(copyId));
        }
        return Result.ok(true);
    }

    private async readInBatches(
        tenantIds: string[],
        read: (tenantId: string) => AsyncResult<StorageCopy | null>
    ): AsyncResult<StorageCopy[]> {
        const copies: StorageCopy[] = [];
        for (let start = 0; start < tenantIds.length; start += CONCURRENT_READS) {
            const batch = tenantIds.slice(start, start + CONCURRENT_READS);
            for (const copy of await Promise.all(batch.map(read))) {
                if (copy.isFail()) {
                    return Result.fail(copy.error);
                }
                if (copy.value) {
                    copies.push(copy.value);
                }
            }
        }
        return Result.ok(copies);
    }

    /* The stored turns of all tenants that were ever copied, by key. */
    private async listTurns(): AsyncResult<Map<string, string>> {
        const turns = new Map<string, string>();
        let cursor: string | undefined;
        do {
            const page = await this.store.list<string>({
                collection: StorageCopyKeys.TURNS,
                limit: TURNS_PER_PAGE,
                cursor
            });
            if (page.isFail()) {
                return this.fail(page.error);
            }
            for (const { key, value } of page.value.items) {
                turns.set(key, value);
            }
            cursor = page.value.cursor ?? undefined;
        } while (cursor);
        return Result.ok(turns);
    }

    /* The copy a stored turn names, or `null` when it has no record any more. */
    private async readCopy(turnValue: string): AsyncResult<StorageCopy | null> {
        const { copyId } = StorageCopyTurn.parse(turnValue);
        const record = await this.get<StorageCopyRecord>(StorageCopyKeys.copy(copyId));
        if (record.isFail()) {
            return Result.fail(record.error);
        }
        return record.value ? this.toCopy(record.value, turnValue) : Result.ok(null);
    }

    private async toCopy(record: StorageCopyRecord, turnValue: string): AsyncResult<StorageCopy> {
        const turn = StorageCopyTurn.parse(turnValue);
        const copy = StorageCopy.fromRecord(record, { turn });
        if (!copy.isUnfinished()) {
            return Result.ok(copy);
        }
        const saved = await this.get<SavedPlace>(StorageCopyKeys.place(record.id));
        return saved.map(saved => {
            return StorageCopy.fromRecord(record, { turn, savedOn: saved?.savedOn });
        });
    }

    private async saveRecord(copy: StorageCopy): AsyncResult<true> {
        const written = await this.store.set(StorageCopyKeys.copy(copy.id), copy.toRecord());
        return written.isOk() ? Result.ok(true) : this.fail(written.error);
    }

    /* `false` when the tenant's turn isn't `from`. `null` is for a tenant that has none. */
    private async changeTurn(
        tenantId: string,
        from: StorageCopyTurn | null,
        to: StorageCopyTurn
    ): AsyncResult<boolean> {
        const written = await this.store.set(StorageCopyKeys.turn(tenantId), to.toString(), {
            // A write without it would take the turn out of the list.
            collection: StorageCopyKeys.TURNS,
            condition: from ? { equals: from.toString() } : { exists: false }
        });
        if (written.isOk()) {
            return Result.ok(true);
        }
        if (written.error instanceof KeyValueConditionFailedError) {
            return Result.ok(false);
        }
        return this.fail(written.error);
    }

    private async get<T>(key: string): AsyncResult<T | null> {
        const found = await this.store.get<T>(key);
        if (found.isOk()) {
            return Result.ok(found.value);
        }
        return found.error instanceof KeyNotFoundError ? Result.ok(null) : this.fail(found.error);
    }

    private fail(error: Error): Result<never, Abstraction.Error> {
        return Result.fail(new StorageCopyPersistenceError(error));
    }
}

export const StorageCopiesRepository = Abstraction.createImplementation({
    implementation: StorageCopiesRepositoryImpl,
    dependencies: [GlobalKeyValueStore]
});
