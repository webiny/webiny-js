import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TenantDataConflict } from "~/domain/tenancy/TenantDataConflict.js";
import { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { Logger } from "~/features/logger/index.js";
import { NullLogger } from "~/features/logger/index.js";
import { TenantCopyFeature } from "~/features/tenancy/TenantCopy/feature.js";
import { DerivedTenantData } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopier } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyCheckpointNotUsableError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyConflictsError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyDiffersError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyFailedError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyGuard } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyTargetInUseError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantDataConflictFinder } from "~/features/tenancy/TenantCopy/index.js";
import { TenantDataReader } from "~/features/tenancy/TenantCopy/index.js";
import { TenantDataWriter } from "~/features/tenancy/TenantCopy/index.js";
import { UnrecognisedRecordsFinder } from "~/features/tenancy/TenantCopy/index.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/index.js";
import type { Tenant } from "~/types/tenancy.js";

const groups = TenantDataKind.create({ id: "groups", label: "groups" });
const logins = TenantDataKind.create({
    id: "logins",
    label: "logins",
    after: [groups],
    isOptional: true
});
const list = ["a", "b", "c"].map(id => TenantDataRecord.single(groups, id, id));

describe("TenantCopier", () => {
    const offline = new Error("The database is offline.");
    let written: string[];
    /* What the target was asked to do, in order. */
    let calls: string[];
    let copied: number;
    let source: Container;
    let target: Container;
    /* The steps that fail. */
    let broken: string[];
    let guarded: ReturnType<TenantCopyGuard.Interface["assertNotInUse"]>;
    let copier: TenantCopier.Interface;

    const step = async <T>(name: string, result: T): Promise<T> => {
        if (broken.includes(name)) {
            throw offline;
        }
        return result;
    };

    const copy = (params: Partial<TenantCopier.Params> = {}) => {
        const tenant = { id: "moved" } as Tenant;
        return copier.copy({ tenant, source: "old", target: "new", batchSize: 1, ...params });
    };

    beforeEach(() => {
        written = [];
        calls = [];
        copied = 3;
        broken = [];
        guarded = Promise.resolve(Result.ok());

        source = new Container();
        source.registerInstance(TenantDataReader, {
            kind: groups,
            read: params => step("read", TenantDataPage.ofList(list, params))
        });
        target = new Container();
        target.registerInstance(TenantDataWriter, {
            kind: groups,
            clear: async () => {
                calls.push("clear groups");
                return step("clear", { hasMore: false });
            },
            write: async records => {
                await step("write", null);
                calls.push("write groups");
                written.push(...records.map(record => record.cursor));
            },
            count: ({ after }) => {
                // In two parts, the last one with a single item.
                const isFirst = after === null;
                const counts = { groups: isFirst ? copied - 1 : 1 };
                return step("count", { counts, next: isFirst ? "b" : null });
            }
        });
        target.registerInstance(TenantDataWriter, {
            kind: logins,
            clear: async () => {
                calls.push("clear logins");
                return { hasMore: false };
            },
            write: async () => {
                calls.push("write logins");
            },
            count: async () => ({ counts: { logins: 1 }, next: null })
        });
        target.registerInstance(DerivedTenantData, {
            from: groups,
            rebuild: () => step("rebuild", undefined)
        });

        const container = new Container();
        TenantCopyFeature.register(container);
        container.registerInstance(Logger, new NullLogger());
        container.registerInstance(TenantCopyGuard, { assertNotInUse: () => guarded });
        container.registerInstance(TenantScopes, {
            withTenant: (
                _: Tenant,
                cb: (scope: unknown) => unknown,
                { storage }: TenantScopes.Options
            ) => step("scope", null).then(() => cb(storage === "old" ? source : target))
        } as unknown as TenantScopes.Interface);
        copier = container.resolve(TenantCopier);
    });

    it.each(["scope", "read", "clear", "write", "rebuild", "count"])(
        "answers with the storage's error when it fails: %s",
        async name => {
            broken = [name];
            const result = await copy();
            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(TenantCopyFailedError);
            expect(result.error.message).toBe(offline.message);
            expect(result.error.data).toEqual({ error: offline });
        }
    );

    it("answers with the guard's error as it is", async () => {
        const inUse = new TenantCopyTargetInUseError("new", "moved");
        guarded = Promise.resolve(Result.fail(inUse));
        expect((await copy()).error).toBe(inUse);
        expect(written).toEqual([]);
    });

    it("ends before the next change to the target when the caller says so", async () => {
        const superseded = new Error("There is a newer copy.");
        let changes = 0;
        const beforeChange = async () => {
            if (++changes > 2) {
                throw superseded;
            }
        };

        const { error } = await copy({ beforeChange });

        expect(error).toBeInstanceOf(TenantCopyFailedError);
        expect(error.data).toEqual({ error: superseded });
        // The third change would have been the second record.
        expect(calls).toEqual(["clear groups", "write groups"]);
        expect(written).toEqual(["a"]);
    });

    it("continues a failed copy from the last checkpoint", async () => {
        let from: TenantCopier.Checkpoint | undefined;
        const afterBatch = async (checkpoint: TenantCopier.Checkpoint) => {
            from = checkpoint;
            if (written.length === 2) {
                broken = ["write"];
            }
            return "continue" as const;
        };
        expect((await copy({ afterBatch })).isFail()).toBe(true);
        expect(written).toEqual(["a", "b"]);

        broken = [];
        expect((await copy({ from })).isOk()).toBe(true);
        expect(written).toEqual(["a", "b", "c"]);
    });

    it.each(["check", "copy", "verify"])(
        "answers with an error of its own when the storages no longer have the checkpoint's kind: %s",
        async stage => {
            target.registerInstance(TenantDataConflictFinder, {
                kind: groups,
                find: async () => []
            });
            let saved = "";
            await copy({
                afterBatch: async checkpoint => {
                    if (checkpoint.stage !== stage || !checkpoint.place) {
                        return "continue";
                    }
                    saved = JSON.stringify(checkpoint);
                    return "stop";
                }
            });
            const from = JSON.parse(saved.replaceAll("groups", "gone")) as TenantCopier.Checkpoint;
            const before = [...calls];

            const { error } = await copy({ from });
            expect(error).toBeInstanceOf(TenantCopyCheckpointNotUsableError);
            expect(error.code).toBe("Tenancy/TenantCopy/CheckpointNotUsable");
            expect(error.message).toContain(`can't continue from "gone`);
            expect(calls).toEqual(before);
        }
    );

    it("leaves out an optional kind that the source can't read", async () => {
        const result = await copy();
        expect(result.value.report).toEqual({
            counts: { groups: { groups: 3 } },
            unrecognised: { count: 0, examples: [] }
        });
        expect(calls).not.toContain("clear logins");
    });

    it("clears everything first, in the opposite order", async () => {
        source.registerInstance(TenantDataReader, {
            kind: logins,
            read: async params => {
                return TenantDataPage.ofList([TenantDataRecord.single(logins, "ann", {})], params);
            }
        });
        expect((await copy({ batchSize: 5 })).isOk()).toBe(true);
        expect(calls).toEqual(["clear logins", "clear groups", "write groups", "write logins"]);
    });

    it("changes nothing when the target would refuse a record", async () => {
        const conflict = TenantDataConflict.taken(groups, { name: "id" }, "b", "b");
        target.registerInstance(TenantDataConflictFinder, {
            kind: groups,
            find: async records => (records.some(({ cursor }) => cursor === "b") ? [conflict] : [])
        });
        const { error } = await copy();
        expect(error).toBeInstanceOf(TenantCopyConflictsError);
        expect(error.message).toBe(
            `The tenant can't be copied to storage "new", and nothing was changed there: one of the groups has the id "b", which another tenant uses there: "b".`
        );
        expect(calls).toEqual([]);
    });

    it("fails when the copy has another count", async () => {
        copied = 2;
        const { error } = await copy();
        expect(error).toBeInstanceOf(TenantCopyDiffersError);
        expect(error.message).toBe(
            `The copy on storage "new" differs from the tenant's data: groups: 3 in the tenant, 2 in the copy.`
        );
    });

    it("reads the records only to copy them, when the reader can count and check without", async () => {
        const reader = source.resolve(TenantDataReader);
        const reads: string[] = [];
        const found: unknown[] = [];
        let stage = "check";
        source = new Container();
        source.registerInstance(TenantDataReader, {
            kind: groups,
            read: params => {
                reads.push(stage);
                return reader.read(params);
            },
            count: async ({ after }) => {
                const isFirst = after === null;
                return { counts: { groups: isFirst ? 1 : 2 }, next: isFirst ? "1" : null };
            },
            readForCheck: async ({ after }) => {
                const record = TenantDataRecord.single(groups, after ?? "first", {});
                return TenantDataPage.empty<object>().withMore([record], after ? null : "last");
            }
        });
        target.registerInstance(TenantDataConflictFinder, {
            kind: groups,
            find: async records => {
                found.push(...records.map(record => record.cursor));
                return [];
            }
        });

        const result = await copy({
            afterBatch: async checkpoint => {
                stage = checkpoint.stage;
                return "continue";
            }
        });
        expect(result.value.report?.counts).toEqual({ groups: { groups: 3 } });
        expect(found).toEqual(["first", "last"]);
        expect(new Set(reads)).toEqual(new Set(["copy"]));
        expect(written).toEqual(["a", "b", "c"]);
    });

    it("uses the copy's own count for a kind that is counted by it", async () => {
        const reader = source.resolve(TenantDataReader);
        const reads: string[] = [];
        let stage = "check";
        source = new Container();
        source.registerInstance(TenantDataReader, {
            kind: groups,
            isCountedByCopy: true,
            read: params => {
                reads.push(stage);
                return reader.read(params);
            }
        });
        const writer = target.resolve(TenantDataWriter);
        /* One of the copied records expired a minute ago. */
        const expiredAt = new Date(Date.now() - 60_000);
        target = new Container();
        target.registerInstance(TenantDataWriter, {
            kind: groups,
            clear: () => writer.clear(),
            write: records => writer.write(records),
            count: async ({ now }) => {
                return { counts: { groups: expiredAt > now ? copied : copied - 1 }, next: null };
            }
        });
        const copyInManyCalls = async () => {
            let from: TenantCopier.Checkpoint | undefined;
            for (;;) {
                const result = await copy({
                    from,
                    afterBatch: async checkpoint => {
                        stage = checkpoint.stage;
                        return "stop";
                    }
                });
                if (result.isFail() || !result.value.checkpoint) {
                    return result;
                }
                from = JSON.parse(JSON.stringify(result.value.checkpoint));
            }
        };

        const { value } = await copyInManyCalls();
        expect(value.report?.counts).toEqual({ groups: { groups: 3 } });
        expect(new Set(reads)).toEqual(new Set(["copy"]));

        copied = 2;
        const { error } = await copyInManyCalls();
        expect(error).toBeInstanceOf(TenantCopyDiffersError);
        expect(error.message).toContain("groups: 3 in the tenant, 2 in the copy");
    });

    it("can stop after a page without records", async () => {
        const { read } = source.resolve(TenantDataReader);
        source = new Container();
        // Nothing on the first two pages.
        source.registerInstance(TenantDataReader, {
            kind: groups,
            read: async params => {
                if (params.after === null || params.after === "1") {
                    return TenantDataPage.empty().withMore([], params.after === null ? "1" : "2");
                }
                return read({ ...params, after: params.after === "2" ? null : params.after });
            }
        });
        const cursors: unknown[] = [];
        const result = await copy({
            afterBatch: async ({ stage, place }) => {
                if (stage === "copy" && place) {
                    cursors.push(place.shard?.cursor);
                }
                return "continue";
            }
        });
        expect(result.value.report?.counts).toEqual({ groups: { groups: 3 } });
        expect(cursors).toEqual(["1", "2", "a", "b", "c"]);
        expect(written).toEqual(["a", "b", "c"]);
    });

    it("can stop after every page and batch, and continues from there", async () => {
        const stages: string[] = [];
        target.registerInstance(TenantDataConflictFinder, { kind: groups, find: async () => [] });
        const pages = [["x"], [], ["y", "z"]];
        source.registerInstance(UnrecognisedRecordsFinder, {
            find: async after => {
                const index = Number(after);
                return { keys: pages[index], next: index < 2 ? String(index + 1) : null };
            }
        });
        let from: TenantCopier.Checkpoint | undefined;
        for (;;) {
            const { value } = await copy({ from, afterBatch: async () => "stop" });
            if (!value.checkpoint) {
                expect(value.stats.transferred).toEqual({ groups: 3 });
                expect(value.report).toEqual({
                    counts: { groups: { groups: 3 } },
                    unrecognised: { count: 3, examples: ["x", "y", "z"] }
                });
                break;
            }
            from = JSON.parse(JSON.stringify(value.checkpoint)) as TenantCopier.Checkpoint;
            stages.push(from.stage);
        }
        expect(written).toEqual(["a", "b", "c"]);
        expect(stages).toEqual([
            "check",
            "check",
            "copy",
            "copy",
            "copy",
            "copy",
            "verify",
            "verify",
            "verify",
            "verify",
            "verify",
            "report",
            "report",
            "report"
        ]);
    });
});
