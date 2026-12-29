import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Knex } from "knex";
import { CopiedRecord } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import { TenantDataKind } from "@webiny/api-core/domain/tenancy/TenantDataKind.js";
import { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import type { CopiedRecords } from "~/tenantCopy/abstractions.js";
import type { KnexClient } from "~/feature/KnexClient/index.js";
import { PgTenantDataWriter } from "~/tenantCopy/PgTenantDataWriter.js";
import type { Orphan } from "~/tenantCopy/PgTenantDataWriter.js";
import type { RecordUse } from "~/tenantCopy/PgTenantDataWriter.js";
import type { StoreMode } from "~/tenantCopy/PgTenantDataWriter.js";

const KIND = TenantDataKind.create({ id: "things", label: "things" });

/* A record, and the one it needs. */
interface Thing {
    id: string;
    name: string;
    in?: string;
}

/* What the storage has, without a database. A transaction that fails changes nothing here. */
class ThingsWriter extends PgTenantDataWriter<Thing> {
    public override readonly kind = KIND;
    public readonly stored = new Map<string, Thing>();
    public readonly verifiedParts: number[] = [];
    /* What each call was asked to store, also when its transaction failed. */
    public readonly storedIds: string[][] = [];
    public timesAskedForUses = 0;
    /* Called for every record whose content is worked out for a fingerprint. */
    public onContent = () => {};
    public onTransaction = () => {};
    /* Somebody else adds it, once, after a batch has locked its rows. */
    public addedMeanwhile: Thing | null = null;
    protected override readonly verifyAtOnce = 3;

    public constructor(notes: Map<string, CopiedRecord>) {
        const transaction = async (work: (trx: unknown) => Promise<unknown>) => {
            const before = new Map(this.stored);
            const { addedMeanwhile } = this;
            this.onTransaction();
            try {
                return await work({});
            } catch (error) {
                this.stored.clear();
                before.forEach((thing, id) => this.stored.set(id, thing));
                // It isn't part of the transaction.
                if (addedMeanwhile) {
                    this.stored.set(addedMeanwhile.id, addedMeanwhile);
                }
                throw error;
            }
        };
        const copied: Partial<CopiedRecords.Interface> = {
            ensureTables: async () => {},
            assertCopy: async () => {},
            markSeen: async () => {},
            find: async () => notes,
            save: async (_trx, _kind, records) => {
                records.forEach(record => notes.set(record.key, record));
            },
            listWritten: async (_kind, { after, limit }) => {
                const keys = [...notes.keys()].filter(key => after === null || key > after);
                const part = keys.slice(0, limit).map(key => notes.get(key)!);
                this.verifiedParts.push(part.length);
                return part;
            },
            countWritten: async () => notes.size
        };
        const knex = { client: { transaction } } as unknown as KnexClient.Interface;
        super(knex, copied as CopiedRecords.Interface);
    }

    /* Gives it another name, as something that depends on the round's changes. */
    public rename(id: string, name: string): Promise<void> {
        return this.rewrite("copy", id, async () => {
            this.stored.set(id, { id, name });
        });
    }

    protected override async ensureTables() {}
    protected override async clearPart() {
        return false;
    }
    protected override async count() {
        return this.stored.size;
    }
    protected override async prepare() {}
    protected override toContent(thing: Thing) {
        this.onContent();
        return thing;
    }
    protected override async readContents(keys: string[]) {
        const found = keys.filter(key => this.stored.has(key));
        return new Map(found.map(key => [key, this.stored.get(key)]));
    }
    protected override async store(
        _trx: Knex.Transaction,
        things: Thing[],
        _prepared: void,
        mode: StoreMode
    ) {
        this.storedIds.push(things.map(({ id }) => id));
        if (this.addedMeanwhile) {
            this.stored.set(this.addedMeanwhile.id, this.addedMeanwhile);
            this.addedMeanwhile = null;
        }
        if (mode === "add" && things.some(({ id }) => this.stored.has(id))) {
            throw Object.assign(new Error("Duplicate key."), { code: "23505" });
        }
        things.forEach(thing => this.stored.set(thing.id, thing));
    }
    protected override async delete(_trx: Knex.Transaction, keys: string[]) {
        keys.forEach(key => this.stored.delete(key));
    }
    protected override async findUses(
        _trx: Knex.Transaction,
        keys: string[],
        batchKeys: string[]
    ): Promise<RecordUse[]> {
        this.timesAskedForUses++;
        return [...this.stored.values()]
            .filter(thing => thing.in && keys.includes(thing.in))
            .map(({ id, in: key }) => ({ key: key!, by: batchKeys.includes(id) ? id : null }));
    }
    protected override async findOrphans(
        _trx: Knex.Transaction,
        records: TenantDataRecord<Thing>[]
    ): Promise<Orphan[]> {
        const known = new Set([...this.stored.keys(), ...records.map(({ key }) => key)]);
        return records
            .filter(({ data }) => data.in && !known.has(data.in))
            .map(({ key, data }) => ({ key, missingKeys: [data.in!] }));
    }
    protected override async findLoops(
        _trx: Knex.Transaction,
        records: TenantDataRecord<Thing>[]
    ): Promise<string[]> {
        const things = new Map(this.stored);
        records.forEach(({ key, data }) => things.set(key, data));
        const isInItself = ({ key, data }: TenantDataRecord<Thing>) => {
            const visited = new Set<string>();
            let id = data.in;
            while (id && !visited.has(id)) {
                visited.add(id);
                id = things.get(id)?.in;
            }
            return visited.has(key);
        };
        return records.filter(isInItself).map(({ key }) => key);
    }
}

describe("PgTenantDataWriter", () => {
    let notes: Map<string, CopiedRecord>;
    let writer: ThingsWriter;

    const toRecord = (thing: Thing) => TenantDataRecord.single(KIND, thing.id, thing);
    const copy = (...things: Thing[]) => {
        return writer.write({ copyId: "copy", records: things.map(toRecord) });
    };
    const catchUp = (
        things: Thing[],
        goneKeys: string[] = [],
        { round = 1, isLastPass = true } = {}
    ) => {
        const records = things.map(toRecord);
        const rest = { round, isLastPass, absentKeys: [], now: new Date() };
        return writer.catchUp({ copyId: "copy", records, goneKeys, ...rest });
    };
    /* What a later pass of the round reads again. */
    const listUnseen = (round: number) => {
        const unseen = [...notes.values()].filter(note => {
            const { source, seenIn } = note.toData();
            return source !== null && seenIn < round;
        });
        return unseen.map(({ key }) => key).sort();
    };
    const conflictOf = (key: string) => notes.get(key)?.toData().conflict;

    beforeEach(() => {
        notes = new Map();
        writer = new ThingsWriter(notes);
    });

    it("keeps a record that was added here after the batch had looked for it", async () => {
        await copy({ id: "a", name: "copied" });
        const ours = { id: "b", name: "ours" };
        writer.addedMeanwhile = ours;
        writer.storedIds.length = 0;

        await catchUp([
            { id: "a", name: "changed" },
            { id: "b", name: "theirs" }
        ]);

        expect(writer.stored.get("b")).toEqual(ours);
        expect(conflictOf("b")).toBe("changedInBoth");
        expect(writer.stored.get("a")).toEqual({ id: "a", name: "changed" });
        expect(conflictOf("a")).toBeNull();
        // The first attempt was undone, so the second one stores "a" again.
        expect(writer.storedIds).toEqual([["a"], ["b"], ["a"]]);
    });

    it("replaces what is there during a copy, which can repeat a batch", async () => {
        await copy({ id: "a", name: "copied" });
        await copy({ id: "a", name: "copied again" });
        expect(writer.stored.get("a")).toEqual({ id: "a", name: "copied again" });
    });

    it("keeps everything around a record that is still used, and asks what uses it once", async () => {
        const chain = [
            { id: "a", name: "a" },
            { id: "b", name: "b", in: "a" },
            { id: "c", name: "c", in: "b" }
        ];
        await copy(...chain, { id: "free", name: "free" }, { id: "x", name: "x", in: "free" });
        writer.stored.set("mine", { id: "mine", name: "mine", in: "c" });

        await catchUp([], ["a", "b", "c", "free", "x"]);

        expect([...writer.stored.keys()]).toEqual(["a", "b", "c", "mine"]);
        expect(["a", "b", "c"].map(conflictOf)).toEqual(["inUse", "inUse", "inUse"]);
        expect(["free", "x"].map(conflictOf)).toEqual([null, null]);
        expect(writer.timesAskedForUses).toBe(1);
    });

    /* Two new things that were read while they swapped places, and what is in them. */
    const LOOP = [
        { id: "one", name: "one", in: "two" },
        { id: "two", name: "two", in: "one" },
        { id: "in-one", name: "in one", in: "one" },
        { id: "deep", name: "deep", in: "in-one" }
    ];
    const SWAPPED = [{ id: "one", name: "one" }, ...LOOP.slice(1)];

    it("postpones what is in new records that were read at different moments", async () => {
        await copy({ id: "moved", name: "moved" });
        const others = [
            { id: "moved", name: "moved", in: "one" },
            { id: "free", name: "free" },
            { id: "lost", name: "lost", in: "nowhere" }
        ];
        await catchUp([...LOOP, ...others], [], { isLastPass: false });

        expect([...writer.stored.keys()]).toEqual(["moved", "free"]);
        expect(writer.stored.get("moved")!.in).toBeUndefined();
        expect(conflictOf("lost")).toBe("needsDeleted");
        const postponed = ["deep", "in-one", "moved", "one", "two"];
        expect(listUnseen(1)).toEqual(postponed);
        expect(postponed.map(conflictOf)).toEqual(postponed.map(() => null));

        await catchUp([...SWAPPED, others[0]], [], { isLastPass: false });

        expect(listUnseen(1)).toEqual([]);
        expect(postponed.map(conflictOf)).toEqual(postponed.map(() => null));
        expect(writer.stored.get("moved")!.in).toBe("one");
        expect(writer.stored.has("deep")).toBe(true);
    });

    it("brings them with the next round when the last pass still can't store them", async () => {
        await catchUp(LOOP);
        const conflicts = LOOP.map(({ id }) => conflictOf(id));
        expect(conflicts).toEqual(["insideItself", "insideItself", "needsRefused", "needsRefused"]);
        expect(writer.stored.size).toBe(0);

        // Only the first one was changed since. One is gone.
        await catchUp(SWAPPED.slice(0, 3), ["deep"], { round: 2 });

        expect([...writer.stored.keys()]).toEqual(["one", "two", "in-one"]);
        expect(LOOP.map(({ id }) => conflictOf(id))).toEqual([null, null, null, null]);
    });

    it("doesn't take a record that the move itself rewrote for one that was edited here", async () => {
        await copy({ id: "a", name: "a" }, { id: "b", name: "b" });
        writer.stored.set("b", { id: "b", name: "edited" });
        writer.stored.set("mine", { id: "mine", name: "mine" });
        await writer.rename("a", "renamed");
        await writer.rename("b", "edited and renamed");
        await writer.rename("mine", "renamed too");
        await writer.rename("gone", "nothing");

        const names = [...writer.stored.values()].map(({ name }) => name);
        expect(names).toEqual(["renamed", "edited and renamed", "renamed too"]);
        expect([...notes.keys()]).toEqual(["a", "b"]);

        await catchUp([
            { id: "a", name: "changed" },
            { id: "b", name: "changed" }
        ]);
        expect(writer.stored.get("a")).toEqual({ id: "a", name: "changed" });
        expect(["a", "b"].map(conflictOf)).toEqual([null, "changedInBoth"]);
    });

    it("lets other work run between two records, and calculates before the transaction", async () => {
        const things = ["a", "b", "c"].map(id => ({ id, name: id }));
        let turns = 0;
        let isDone = false;
        const countTurns = () => {
            turns++;
            if (!isDone) {
                setImmediate(countTurns);
            }
        };
        setImmediate(countTurns);
        const seen: (number | "transaction")[] = [];
        writer.onContent = () => seen.push(turns);
        writer.onTransaction = () => seen.push("transaction");

        await copy(...things);
        const copied = seen.splice(0);
        await catchUp(things);
        const compared = seen.splice(0);
        isDone = true;

        for (const [a, b, c, last] of [copied, compared]) {
            expect(a).toBeLessThan(b as number);
            expect(b).toBeLessThan(c as number);
            expect(last).toBe("transaction");
        }
    });

    it("checks fewer records at once than it's asked to, when they take long to read", async () => {
        await copy(...["a", "b", "c", "d"].map(id => ({ id, name: id })));
        const first = await writer.verify({ after: null, limit: 1000 });
        expect(first).toMatchObject({ types: ["things", "things", "things"], next: "c" });
        const last = await writer.verify({ after: first.next, limit: 1000 });
        expect(last).toEqual({ types: ["things"], differences: [], next: null });
        expect(writer.verifiedParts).toEqual([3, 1]);

        await writer.verify({ after: null, limit: 2 });
        expect(writer.verifiedParts.at(-1)).toBe(2);
    });
});
