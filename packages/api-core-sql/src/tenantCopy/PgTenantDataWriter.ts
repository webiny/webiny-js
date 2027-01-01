import { setImmediate as nextTurn } from "node:timers/promises";
import type { Knex } from "knex";
import { ContentFingerprint } from "@webiny/api-core/domain/tenancy/ContentFingerprint.js";
import { CopiedRecord } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import { RefusedRecord } from "@webiny/api-core/domain/tenancy/RefusedRecord.js";
import { TenantDataDifference } from "@webiny/api-core/domain/tenancy/TenantDataDifference.js";
import type { TenantDataKind } from "@webiny/api-core/domain/tenancy/TenantDataKind.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import type { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { CopiedRecords } from "./abstractions.js";
import type { KnexClient } from "~/feature/KnexClient/index.js";
import { RacingTransaction } from "~/query/RacingTransaction.js";

/* Records per query that reads their content. */
const READ_AT_ONCE = 50;

/* Something here that needs a record. */
export interface RecordUse {
    /* The record that it needs. */
    key: string;
    /* Its own key, when it's one of the records of the batch. `null` for anything else. */
    by: string | null;
}

/* A record that needs others that aren't here. */
export interface Orphan {
    key: string;
    missingKeys: string[];
}

/*
 * - `replace`: the records that are there are updated.
 * - `add`: none of them was there when the batch locked its rows. One that was added since must make it
 *   fail with a unique violation: the batch then starts over, and compares the two.
 */
export type StoreMode = "add" | "replace";

export interface ReadContentsOptions {
    db: Knex;
    /* Locks the rows until the end of the transaction. */
    lock: boolean;
}

export interface PrepareOptions {
    /* The tenant can be running here. */
    isCatchUp: boolean;
}

/* What a call has changed, before its transaction ends. */
export interface WrittenChanges<TData> {
    written: TData[];
    /* The keys of the written ones that weren't here. Only a catch-up knows them. */
    addedKeys: string[];
    deletedKeys: string[];
    /* The tenant can be running here. */
    isCatchUp: boolean;
}

/* What the old storage has for a record now. */
interface Incoming<TData> {
    key: string;
    /* `null` when it's gone. */
    record: TenantDataRecord<TData> | null;
    fingerprint: string | null;
    known: CopiedRecord;
}

/*
 * Writes one kind of a tenant's data to Postgres, and notes what it wrote. The rules of a move are here,
 * and a storage only says how its records are stored.
 */
export abstract class PgTenantDataWriter<
    TData,
    TPrepared = void
> implements TenantDataWriter.Interface<TData> {
    public abstract readonly kind: TenantDataKind;
    protected readonly readAtOnce: number = READ_AT_ONCE;
    /* The most records that one part of the check may have. */
    protected readonly verifyAtOnce: number = Infinity;

    protected constructor(
        protected readonly knex: KnexClient.Interface,
        protected readonly copied: CopiedRecords.Interface
    ) {}

    protected abstract ensureTables(): Promise<void>;
    /* Answers whether there can be more. */
    protected abstract clearPart(): Promise<boolean>;
    /* All of the tenant's records of this kind. */
    protected abstract count(): Promise<number>;
    /* What `readContents` answers with once the record is stored. */
    protected abstract toContent(data: TData): unknown;
    /* By key, without the ones that aren't there. */
    protected abstract readContents(
        keys: string[],
        options: ReadContentsOptions
    ): Promise<Map<string, unknown>>;
    /*
     * Adds the records, or updates the ones that are there. Not by deleting and adding them again: an
     * edit that waits for their rows would then find none, and be lost.
     */
    protected abstract store(
        trx: Knex.Transaction,
        records: TData[],
        prepared: TPrepared,
        mode: StoreMode
    ): Promise<void>;
    protected abstract delete(trx: Knex.Transaction, keys: string[]): Promise<void>;
    /* Reads what `store` needs from elsewhere, before the transaction: it can need a connection. */
    protected abstract prepare(records: TData[], options: PrepareOptions): Promise<TPrepared>;

    /* What a record is counted under. */
    protected typeOf(_key: string): string {
        return this.kind.id;
    }

    /* The keys of the records that can be stored now. The others come again in a later round. */
    protected async pickStorable(
        _trx: Knex.Transaction,
        records: TenantDataRecord<TData>[]
    ): Promise<Set<string>> {
        return new Set(records.map(record => record.key));
    }

    /*
     * The records with a value that another record here has, which stays. The ones with `replacedKeys`
     * are deleted or updated, so their values are free.
     */
    protected async findTaken(
        _trx: Knex.Transaction,
        _records: TenantDataRecord<TData>[],
        _replacedKeys: Set<string>,
        _prepared: TPrepared
    ): Promise<RefusedRecord[]> {
        return [];
    }

    /*
     * What here needs the records with these keys. `batchKeys` are the ones that the batch deletes or
     * updates: whether they still need something depends on which of them are refused. `records` are the
     * ones it adds or updates. Asked once per batch, because it can take a while.
     */
    protected async findUses(
        _trx: Knex.Transaction,
        _keys: string[],
        _batchKeys: string[],
        _records: TenantDataRecord<TData>[]
    ): Promise<RecordUse[]> {
        return [];
    }

    /* The records that need something that isn't here. `absentKeys` aren't on the old storage either. */
    protected async findOrphans(
        _trx: Knex.Transaction,
        _records: TenantDataRecord<TData>[],
        _absentKeys: string[]
    ): Promise<Orphan[]> {
        return [];
    }

    /* The records that need one of another kind, such as their model, that isn't here and won't come. */
    protected findUnsupported(
        _records: TenantDataRecord<TData>[],
        _prepared: TPrepared
    ): RefusedRecord[] {
        return [];
    }

    /*
     * The records that can't be stored because they would be inside themselves here. Until the transaction
     * ends, nobody else may cause that either.
     */
    protected async findLoops(
        _trx: Knex.Transaction,
        _records: TenantDataRecord<TData>[]
    ): Promise<string[]> {
        return [];
    }

    protected async afterChange(
        _trx: Knex.Transaction,
        _changes: WrittenChanges<TData>,
        _prepared: TPrepared
    ): Promise<void> {}

    public async clear(): Promise<TenantDataWriter.ClearResult> {
        await this.ensureTables();
        return { hasMore: await this.clearPart() };
    }

    public async write({ copyId, records }: TenantDataWriter.WriteParams<TData>): Promise<void> {
        await this.ensureAllTables();
        const prepared = await this.prepare(
            records.map(record => record.data),
            { isCatchUp: false }
        );
        const notes = new Map<string, CopiedRecord>();
        for (const { key, data, expiresAt } of records) {
            const fingerprint = await this.toFingerprint(data);
            notes.set(key, CopiedRecord.copied(key, fingerprint, expiresAt));
        }
        await this.knex.client.transaction(async trx => {
            await this.copied.assertCopy(trx, copyId);
            const storable = await this.pickStorable(trx, records);
            const stored = records.filter(record => storable.has(record.key));
            const written = stored.map(record => record.data);
            await this.store(trx, written, prepared, "replace");
            await this.afterChange(
                trx,
                { written, addedKeys: [], deletedKeys: [], isCatchUp: false },
                prepared
            );
            const storedNotes = stored.flatMap(({ key }) => notes.get(key) ?? []);
            await this.copied.save(trx, this.kind, storedNotes);
        });
    }

    public async verify(
        params: TenantDataWriter.VerifyParams
    ): Promise<TenantDataWriter.VerifyResult> {
        await this.ensureAllTables();
        const { after } = params;
        const limit = Math.min(params.limit, this.verifyAtOnce);
        const expected = await this.copied.listWritten(this.kind, { after, limit });
        const types: string[] = [];
        const differences: TenantDataDifference[] = [];
        for (let start = 0; start < expected.length; start += this.readAtOnce) {
            const batch = expected.slice(start, start + this.readAtOnce);
            const contents = await this.readContents(
                batch.map(record => record.key),
                { db: this.knex.client, lock: false }
            );
            for (const record of batch) {
                const { key } = record;
                const current = await this.pickFingerprint(contents, key);
                if (current === null) {
                    differences.push(TenantDataDifference.missing(this.kind, key));
                } else if (!record.isAsWritten(current)) {
                    differences.push(TenantDataDifference.changed(this.kind, key));
                } else {
                    types.push(this.typeOf(key));
                }
            }
        }
        if (expected.length === limit) {
            return { types, differences, next: expected[expected.length - 1].key };
        }

        // Every record that was written is there. Is there anything else?
        const written = await this.copied.countWritten(this.kind);
        const found = await this.count();
        if (differences.length === 0 && written !== found) {
            differences.push(TenantDataDifference.count(this.kind, written, found));
        }
        return { types, differences, next: null };
    }

    public async listUnseen(params: TenantDataWriter.UnseenParams): Promise<string[]> {
        await this.copied.ensureTables();
        return this.copied.listUnseen(this.kind, params);
    }

    public async catchUp(params: TenantDataWriter.CatchUpParams<TData>): Promise<void> {
        const { copyId, round } = params;
        await this.ensureAllTables();
        const { changed, unchangedKeys } = await this.compareWithNotes(params);
        if (changed.length === 0) {
            await this.knex.client.transaction(async trx => {
                await this.copied.assertCopy(trx, copyId);
                await this.copied.markSeen(trx, this.kind, unchangedKeys, round);
            });
            return;
        }

        const prepared = await this.prepare(
            changed.flatMap(({ record }) => (record ? [record.data] : [])),
            { isCatchUp: true }
        );
        await new RacingTransaction(this.knex.client).run(async trx => {
            await this.copied.assertCopy(trx, copyId);
            const notes = await this.carryOver(trx, changed, params, prepared);
            await this.copied.save(trx, this.kind, notes);
            await this.copied.markSeen(trx, this.kind, unchangedKeys, round);
        });
    }

    /*
     * Changes a record that is here, whoever wrote it, for a reason that isn't its own content on the old
     * storage. When it was still as the move wrote it, it stays so: it doesn't look edited here later.
     */
    protected async rewrite(
        copyId: string,
        key: string,
        change: (trx: Knex.Transaction) => Promise<void>
    ): Promise<void> {
        // Before the transaction, because it uses a connection of its own. Only the move changes notes.
        const known = (await this.copied.find(this.kind, [key])).get(key);
        await new RacingTransaction(this.knex.client).run(async trx => {
            await this.copied.assertCopy(trx, copyId);
            const readCurrent = async () => {
                const contents = await this.readContents([key], { db: trx, lock: true });
                return this.pickFingerprint(contents, key);
            };
            const before = await readCurrent();
            if (before === null) {
                return;
            }
            await change(trx);
            const after = await readCurrent();
            if (known?.isAsWritten(before) && after !== null) {
                await this.copied.save(trx, this.kind, [known.rewrite(after)]);
            }
        });
    }

    /* Which records the old storage has changed since a round, or the copy, last read them. */
    private async compareWithNotes({
        records,
        goneKeys,
        now
    }: TenantDataWriter.CatchUpParams<TData>) {
        const keys = [...records.map(record => record.key), ...goneKeys];
        const notes = await this.copied.find(this.kind, keys);

        const changed: Incoming<TData>[] = [];
        const unchangedKeys: string[] = [];
        const compare = async (key: string, record: TenantDataRecord<TData> | null) => {
            const known = notes.get(key);
            const isGone = record === null || record.skipped;
            if (!known && isGone) {
                // It was never copied.
                return;
            }
            const fingerprint = record && (await this.toFingerprint(record.data));
            if (known?.isUnchangedInSource(fingerprint, isGone, now)) {
                unchangedKeys.push(key);
                return;
            }
            changed.push({ key, record, fingerprint, known: known ?? CopiedRecord.unknown(key) });
        };
        for (const record of records) {
            await compare(record.key, record);
        }
        for (const key of goneKeys) {
            await compare(key, null);
        }
        return { changed, unchangedKeys };
    }

    /* Changes what only the old storage has changed. Answers with the notes about all of them. */
    private async carryOver(
        trx: Knex.Transaction,
        changed: Incoming<TData>[],
        { round, absentKeys, isLastPass, now }: TenantDataWriter.CatchUpParams<TData>,
        prepared: TPrepared
    ): Promise<CopiedRecord[]> {
        const contents = await this.readContents(
            changed.map(({ key }) => key),
            { db: trx, lock: true }
        );
        const notes: CopiedRecord[] = [];
        const toApply = new Map<string, Incoming<TData>>();
        for (const incoming of changed) {
            const { key, record, fingerprint, known } = incoming;
            const current = await this.pickFingerprint(contents, key);
            const decision = known.decide(fingerprint, current, now);
            if (decision === "apply") {
                toApply.set(key, incoming);
            } else if (decision === "agrees") {
                notes.push(known.agree(fingerprint, record?.expiresAt ?? null, round));
            } else {
                const reason = known.explainConflict(fingerprint, current);
                notes.push(known.refuse(fingerprint, round, reason));
            }
        }

        const uses = await this.findUsesOfDeleted(trx, toApply);
        // What needs one of these can be stored once they are, so it's tried again with them.
        const triedAgainKeys = new Set<string>();
        // Each one that is refused can be in the way of another one.
        for (;;) {
            const refused = this.pickInUse(uses, toApply);
            refused.push(
                ...(await this.findRefused(trx, toApply, prepared, absentKeys, triedAgainKeys))
            );
            if (refused.length === 0) {
                break;
            }
            for (const refusal of refused) {
                const incoming = toApply.get(refusal.key);
                if (!incoming) {
                    continue;
                }
                toApply.delete(refusal.key);
                if (refusal.canPass) {
                    triedAgainKeys.add(refusal.key);
                }
                const { known, fingerprint } = incoming;
                notes.push(
                    refusal.isFinal(isLastPass)
                        ? known.refuse(fingerprint, round, refusal.reason, refusal.field)
                        : known.postpone(fingerprint)
                );
            }
        }

        const { records, deletedKeys } = this.split(toApply);
        const storable = await this.pickStorable(trx, records);
        const stored = records.filter(({ key }) => storable.has(key));
        const written = stored.map(({ data }) => data);
        const addedKeys = stored.map(({ key }) => key).filter(key => !contents.has(key));
        // The deletions first, and the additions last: a record can get a value that another one had.
        await this.delete(trx, deletedKeys);
        for (const mode of ["replace", "add"] as const) {
            const isThere = mode === "replace";
            const part = stored.filter(({ key }) => contents.has(key) === isThere);
            if (part.length > 0) {
                const data = part.map(record => record.data);
                await this.store(trx, data, prepared, mode);
            }
        }
        const changes = { written, addedKeys, deletedKeys, isCatchUp: true };
        await this.afterChange(trx, changes, prepared);
        for (const { key, record, fingerprint, known } of toApply.values()) {
            if (!record || storable.has(key)) {
                notes.push(known.apply(fingerprint, record?.expiresAt ?? null, round));
            }
        }
        return notes;
    }

    private async findUsesOfDeleted(
        trx: Knex.Transaction,
        toApply: Map<string, Incoming<TData>>
    ): Promise<RecordUse[]> {
        const { records, deletedKeys } = this.split(toApply);
        if (deletedKeys.length === 0) {
            return [];
        }
        return this.findUses(trx, deletedKeys, [...toApply.keys()], records);
    }

    /* The records that can't be deleted: something that stays as it is needs them. */
    private pickInUse(uses: RecordUse[], toApply: Map<string, Incoming<TData>>): RefusedRecord[] {
        const inUse = uses
            .filter(({ key, by }) => toApply.has(key) && (by === null || !toApply.has(by)))
            .map(({ key }) => key);
        return [...new Set(inUse)].map(key => RefusedRecord.inUse(key));
    }

    private async findRefused(
        trx: Knex.Transaction,
        toApply: Map<string, Incoming<TData>>,
        prepared: TPrepared,
        absentKeys: string[],
        triedAgainKeys: Set<string>
    ): Promise<RefusedRecord[]> {
        const { records } = this.split(toApply);
        if (records.length === 0) {
            return [];
        }
        const orphans = await this.findOrphans(trx, records, absentKeys);
        const loops = await this.findLoops(trx, records);
        // DynamoDB doesn't enforce unique fields.
        const conflicts = this.kind.findConflicts(records);
        const replacedKeys = new Set(toApply.keys());
        return [
            ...orphans.map(({ key, missingKeys }) => {
                return missingKeys.every(missing => triedAgainKeys.has(missing))
                    ? RefusedRecord.needsRefused(key)
                    : RefusedRecord.needsDeleted(key);
            }),
            ...this.findUnsupported(records, prepared),
            ...loops.map(key => RefusedRecord.insideItself(key)),
            ...conflicts.flatMap(conflict => conflict.refusedRecords()),
            ...(await this.findTaken(trx, records, replacedKeys, prepared))
        ];
    }

    private split(toApply: Map<string, Incoming<TData>>) {
        const incoming = [...toApply.values()];
        return {
            records: incoming.flatMap(({ record }) => (record ? [record] : [])),
            deletedKeys: incoming.filter(({ record }) => !record).map(({ key }) => key)
        };
    }

    /* `null` when the record isn't there. */
    private async pickFingerprint(
        contents: Map<string, unknown>,
        key: string
    ): Promise<string | null> {
        return contents.has(key) ? this.calculate(() => contents.get(key)) : null;
    }

    private async toFingerprint(data: TData): Promise<string> {
        return this.calculate(() => this.toContent(data));
    }

    /*
     * One record at a time, and other work in between: a standalone server answers requests in the
     * process that also moves a tenant, and a large record takes a while.
     */
    private async calculate(getContent: () => unknown): Promise<string> {
        await nextTurn();
        return ContentFingerprint.of(getContent());
    }

    private async ensureAllTables(): Promise<void> {
        await this.copied.ensureTables();
        await this.ensureTables();
    }
}
