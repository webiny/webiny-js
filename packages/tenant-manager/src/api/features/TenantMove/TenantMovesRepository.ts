import { Result } from "@webiny/feature/api";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyNotFoundError } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueConditionFailedError } from "@webiny/api-core/features/keyValueStore/index.js";
import { TenantMovePersistenceError } from "~/api/domain/errors.js";
import { TenantMove } from "~/api/domain/TenantMove.js";
import type { StoredTenantMove } from "~/api/domain/TenantMove.js";
import { TenantMoveKeys } from "~/api/domain/TenantMoveKeys.js";
import { TenantMoveTurn } from "~/api/domain/TenantMoveTurn.js";
import type { TenantMoveRun } from "~/api/domain/TenantMoveTurn.js";
import { TenantMovesRepository as Abstraction } from "./abstractions.js";

const CONCURRENT_READS = 10;
const READS_OF_LATEST = 2;
const TURNS_PER_PAGE = 1000;

type AsyncResult<T> = Promise<Result<T, Abstraction.Error>>;

class TenantMovesRepositoryImpl implements Abstraction.Interface {
    public constructor(private readonly store: GlobalKeyValueStore.Interface) {}

    public async getLatest(tenantId: string): AsyncResult<TenantMove | null> {
        for (let attempt = 1; attempt <= READS_OF_LATEST; attempt++) {
            const turn = await this.get<string>(TenantMoveKeys.turn(tenantId));
            if (turn.isFail()) {
                return Result.fail(turn.error);
            }
            if (turn.value === null) {
                return Result.ok(null);
            }
            const move = await this.readMove(TenantMoveTurn.parse(turn.value));
            if (move.isFail() || move.value) {
                return move;
            }
            // The move was replaced between the two reads, or this read is a moment behind.
        }
        const error = new Error("The move has just been started or replaced. Try again.");
        return Result.fail(new TenantMovePersistenceError(error));
    }

    public async listLatest(tenantIds: string[]): AsyncResult<TenantMove[]> {
        if (tenantIds.length <= CONCURRENT_READS) {
            // Cheaper than all turns, whose number grows with every tenant that is moved.
            return this.readInBatches(tenantIds, tenantId => this.getLatest(tenantId));
        }
        const turns = await this.listTurns();
        if (turns.isFail()) {
            return Result.fail(turns.error);
        }
        const moved = tenantIds.filter(tenantId => turns.value.has(TenantMoveKeys.turn(tenantId)));
        return this.readInBatches(moved, async tenantId => {
            const turn = turns.value.get(TenantMoveKeys.turn(tenantId))!;
            const move = await this.readMove(TenantMoveTurn.parse(turn));
            // The move was replaced or forgotten after the turns were listed.
            return move.isOk() && !move.value ? this.getLatest(tenantId) : move;
        });
    }

    public async start(move: TenantMove, previous: TenantMove | null): AsyncResult<boolean> {
        // Before the turn, which must never name a move that doesn't exist.
        const saved = await this.store.set(TenantMoveKeys.move(move.id), move.toStored(new Date()));
        if (saved.isFail()) {
            return this.fail(saved.error);
        }
        const started = await this.replaceTurn(move.tenantId, previous?.turn ?? null, move.turn);
        if (started.isFail()) {
            return started;
        }
        const obsoleteId = started.value ? previous?.id : move.id;
        if (obsoleteId) {
            // Nothing refers to it any more, so it does no harm if this fails.
            await this.store.delete(TenantMoveKeys.move(obsoleteId));
        }
        return started;
    }

    public async findRun(run: TenantMoveRun): AsyncResult<Abstraction.Run> {
        for (const turn of TenantMoveTurn.ofRun(run)) {
            // A write that changes nothing: unlike a read, it always sees the latest value.
            const holds = await this.writeTurn(run.tenantId, turn, turn);
            if (holds.isFail()) {
                return Result.fail(holds.error);
            }
            if (!holds.value) {
                continue;
            }
            const move = await this.readMove(turn);
            return move.map(move => {
                const isUsable = move !== null && !move.isOutdated;
                return isUsable ? { status: "current", move } : { status: "outdated" };
            });
        }
        return Result.ok({ status: "superseded" });
    }

    public changeTurn({ tenantId, turn }: TenantMove, to: TenantMoveTurn): AsyncResult<boolean> {
        return this.replaceTurn(tenantId, turn, to);
    }

    public hasTurn({ tenantId, turn }: TenantMove): AsyncResult<boolean> {
        return this.writeTurn(tenantId, turn, turn);
    }

    public async save(move: TenantMove): AsyncResult<boolean> {
        const saved = await this.store.set(
            TenantMoveKeys.move(move.id),
            move.toStored(new Date()),
            {
                // Otherwise the task of a deleted tenant would bring it back.
                condition: { exists: true }
            }
        );
        return this.toOutcome(saved);
    }

    public async forgetTenant(tenantId: string): AsyncResult<true> {
        const turnKey = TenantMoveKeys.turn(tenantId);
        const turn = await this.get<string>(turnKey);
        if (turn.isFail()) {
            return Result.fail(turn.error);
        }
        const deleted = await this.store.delete(turnKey);
        if (deleted.isFail()) {
            return this.fail(deleted.error);
        }
        if (turn.value !== null) {
            const { moveId } = TenantMoveTurn.parse(turn.value);
            await this.store.delete(TenantMoveKeys.move(moveId));
        }
        return Result.ok(true);
    }

    private async readInBatches(
        tenantIds: string[],
        read: (tenantId: string) => AsyncResult<TenantMove | null>
    ): AsyncResult<TenantMove[]> {
        const moves: TenantMove[] = [];
        for (let start = 0; start < tenantIds.length; start += CONCURRENT_READS) {
            const batch = tenantIds.slice(start, start + CONCURRENT_READS);
            for (const move of await Promise.all(batch.map(read))) {
                if (move.isFail()) {
                    return Result.fail(move.error);
                }
                if (move.value) {
                    moves.push(move.value);
                }
            }
        }
        return Result.ok(moves);
    }

    /* The stored turns of all tenants that were ever moved, by key. */
    private async listTurns(): AsyncResult<Map<string, string>> {
        const turns = new Map<string, string>();
        let cursor: string | undefined;
        do {
            const page = await this.store.list<string>({
                collection: TenantMoveKeys.TURNS,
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

    /* The move a turn names, or `null` when nothing is saved of it any more. */
    private async readMove(turn: TenantMoveTurn): AsyncResult<TenantMove | null> {
        const stored = await this.get<StoredTenantMove>(TenantMoveKeys.move(turn.moveId));
        return stored.map(stored => stored && TenantMove.fromStored(stored, turn));
    }

    /*
     * DynamoDB can answer with an error after it has written something. The write is then sent again, and
     * refused because of itself.
     */
    private async replaceTurn(
        tenantId: string,
        from: TenantMoveTurn | null,
        to: TenantMoveTurn
    ): AsyncResult<boolean> {
        const replaced = await this.writeTurn(tenantId, from, to);
        const isRefused = replaced.isOk() && !replaced.value;
        return isRefused ? this.writeTurn(tenantId, to, to) : replaced;
    }

    /* `false` when the tenant's turn isn't `from`. `null` is for a tenant that has none. */
    private async writeTurn(
        tenantId: string,
        from: TenantMoveTurn | null,
        to: TenantMoveTurn
    ): AsyncResult<boolean> {
        const written = await this.store.set(TenantMoveKeys.turn(tenantId), to.toString(), {
            // A write without it would take the turn out of the list.
            collection: TenantMoveKeys.TURNS,
            condition: from ? { equals: from.toString() } : { exists: false }
        });
        return this.toOutcome(written);
    }

    private toOutcome(
        written: Awaited<ReturnType<GlobalKeyValueStore.Interface["set"]>>
    ): Result<boolean, Abstraction.Error> {
        if (written.isOk()) {
            return Result.ok(true);
        }
        const isRefused = written.error instanceof KeyValueConditionFailedError;
        return isRefused ? Result.ok(false) : this.fail(written.error);
    }

    private async get<T>(key: string): AsyncResult<T | null> {
        const found = await this.store.get<T>(key);
        if (found.isOk()) {
            return Result.ok(found.value);
        }
        return found.error instanceof KeyNotFoundError ? Result.ok(null) : this.fail(found.error);
    }

    private fail(error: Error): Result<never, Abstraction.Error> {
        return Result.fail(new TenantMovePersistenceError(error));
    }
}

export const TenantMovesRepository = Abstraction.createImplementation({
    implementation: TenantMovesRepositoryImpl,
    dependencies: [GlobalKeyValueStore]
});
