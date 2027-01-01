import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TenantCopyProgress } from "~/domain/tenancy/TenantCopyProgress.js";
import { TenantDataConflict } from "~/domain/tenancy/TenantDataConflict.js";
import { TenantDataDifference } from "~/domain/tenancy/TenantDataDifference.js";
import { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { Logger } from "~/features/logger/index.js";
import { NullLogger } from "~/features/logger/index.js";
import { TenantCopyFeature } from "~/features/tenancy/TenantCopy/feature.js";
import { DerivedTenantData } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopier } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyAccessNotRefreshedError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyCheckpointNotUsableError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyConflictsError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyDiffersError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyFailedError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyGuard } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyLedger } from "~/features/tenancy/TenantCopy/index.js";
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
    uniqueFields: [{ name: "email" }],
    decidesAccess: true,
    isOptional: true
});
const list = ["a", "b", "c"].map(id => TenantDataRecord.single(groups, id, id));

describe("TenantCopier", () => {
    const offline = new Error("The database is offline.");
    let written: string[];
    /* What the target was asked to do, in order. */
    let calls: string[];
    /* The records whose content isn't what was copied. */
    let damaged: string[];
    /* What the source's logins had when they were copied, and no longer lists. */
    let gone: string[];
    let conflicts: TenantCopyLedger.Summary["conflicts"];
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
        return copier.copy({
            tenant,
            source: "old",
            target: "new",
            copyId: "copy-1",
            batchSize: 1,
            ...params
        });
    };

    beforeEach(() => {
        written = [];
        calls = [];
        damaged = [];
        gone = [];
        conflicts = [];
        broken = [];
        guarded = Promise.resolve(Result.ok());

        source = new Container();
        source.registerInstance(TenantDataReader, {
            kind: groups,
            read: params => step("read", TenantDataPage.ofList(list, params)),
            find: async () => []
        });
        target = new Container();
        target.registerInstance(TenantDataWriter, {
            kind: groups,
            clear: async () => {
                calls.push("clear groups");
                return step("clear", { hasMore: false });
            },
            write: async ({ records }) => {
                await step("write", null);
                calls.push("write groups");
                written.push(...records.map(record => record.key));
            },
            verify: ({ after }) => {
                // In two parts, the last one with a single record.
                const isFirst = after === null;
                return step("verify", {
                    types: isFirst ? ["groups", "groups"] : ["groups"],
                    differences: isFirst
                        ? []
                        : damaged.map(key => {
                              return TenantDataDifference.changed(groups, key);
                          }),
                    next: isFirst ? "b" : null
                });
            },
            listUnseen: async () => [],
            catchUp: async () => {
                calls.push("catch up groups");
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
            verify: async () => ({ types: ["logins"], differences: [], next: null }),
            listUnseen: async () => gone,
            catchUp: async ({ records, goneKeys }) => {
                const keys = records.map(record => record.key);
                calls.push(`catch up logins: ${keys}, gone: ${goneKeys}`);
            }
        });
        target.registerInstance(TenantCopyLedger, {
            open: async copyId => {
                calls.push(`open ${copyId}`);
                return step("open", { hasMore: false });
            },
            startRound: async () => 1,
            summarise: async () => ({ changes: {}, conflictCount: conflicts.length, conflicts }),
            close: async () => ({ hasMore: false })
        });
        target.registerInstance(DerivedTenantData, {
            from: groups,
            rebuild: () => step("rebuild", undefined)
        });

        const container = new Container();
        TenantCopyFeature.register(container);
        container.registerInstance(Logger, new NullLogger());
        container.registerInstance(TenantCopyGuard, {
            assertNotInUse: () => guarded,
            assertInUse: () => guarded
        });
        container.registerInstance(TenantScopes, {
            withTenant: (
                _: Tenant,
                cb: (scope: unknown) => unknown,
                { storage }: TenantScopes.Options
            ) => step("scope", null).then(() => cb(storage === "old" ? source : target))
        } as unknown as TenantScopes.Interface);
        copier = container.resolve(TenantCopier);
    });

    /* "dan" isn't in the list, but can be looked up. */
    const readLogins = (...ids: string[]) => {
        const toRecord = (id: string) => {
            return TenantDataRecord.single(logins, id, { email: `${id}@example.com` });
        };
        source.registerInstance(TenantDataReader, {
            kind: logins,
            read: async params => TenantDataPage.ofList(ids.map(toRecord), params),
            find: async ({ keys }) => keys.filter(key => key === "dan").map(toRecord)
        });
    };

    it.each(["scope", "read", "open", "clear", "write", "rebuild", "verify"])(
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
            if (++changes > 3) {
                throw superseded;
            }
        };

        const { error } = await copy({ beforeChange });

        expect(error).toBeInstanceOf(TenantCopyFailedError);
        expect(error.data).toEqual({ error: superseded });
        // The fourth change would have been the second record.
        expect(calls).toEqual(["open copy-1", "clear groups", "write groups"]);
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

    it("copies what a record needs with it, unless it's gone or skipped", async () => {
        const needs: Record<string, string[]> = {
            a: ["folder", "expired", "gone"],
            folder: ["top"]
        };
        const [reader] = source.resolveAll(TenantDataReader);
        const looks: string[][] = [];
        reader.find = async ({ keys }) => {
            looks.push(keys);
            return keys
                .filter(key => key !== "gone")
                .map(key => {
                    const skipped = key === "expired";
                    return TenantDataRecord.single(groups, key, key, { skipped });
                });
        };
        const [writer] = target.resolveAll(TenantDataWriter);
        writer.findNeeded = async records => {
            const needed = records.flatMap(record => needs[record.key] ?? []);
            return needed.filter(key => !written.includes(key));
        };

        const { value } = await copy();

        expect(written).toEqual(["a", "folder", "top", "b", "c"]);
        expect(looks).toEqual([["folder", "expired", "gone"], ["top"]]);
        // What the source listed.
        expect(value.stats.transferred).toEqual({ groups: 3 });
    });

    it("leaves out an optional kind that the source can't read", async () => {
        const result = await copy();
        expect(result.value.report).toEqual({
            counts: { groups: { groups: 3 } },
            unrecognised: { count: 0, examples: [] }
        });
        expect(calls).not.toContain("clear logins");
    });

    it("clears everything first, in the opposite order", async () => {
        readLogins("ann");
        expect((await copy({ batchSize: 5 })).isOk()).toBe(true);
        expect(calls.slice(0, 5)).toEqual([
            "open copy-1",
            "clear logins",
            "clear groups",
            "write groups",
            "write logins"
        ]);
    });

    it("brings what decides who has access up to date at the very end", async () => {
        readLogins("ann", "bob");
        // One of them is still there, and only the list lacked it.
        const { find } = source.resolveAll(TenantDataReader)[1];
        gone = ["ann", "carl", "dan"];
        expect(await find({ keys: ["dan"], now: new Date() })).toHaveLength(1);

        expect((await copy()).isOk()).toBe(true);
        expect(calls.at(-1)).toBe("catch up logins: ann,bob,dan, gone: carl");
        expect(calls).not.toContain("catch up groups");
    });

    it("isn't finished when someone's access can't be brought up to date", async () => {
        readLogins("ann");
        conflicts = [{ kind: "logins", key: "ann", reason: "taken", field: "email" }];
        const { error } = await copy();
        expect(error).toBeInstanceOf(TenantCopyAccessNotRefreshedError);
        expect(error.message).toBe(
            `The tenant can't be moved to storage "new", because of a change made during the copy: one of the logins has the email of another record on the new storage: "ann".`
        );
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

    it("fails when a record isn't what was copied", async () => {
        damaged = ["c"];
        const { error } = await copy();
        expect(error).toBeInstanceOf(TenantCopyDiffersError);
        expect(error.message).toBe(
            `The copy on storage "new" differs from what was copied: one of the groups has other content in the copy: "c".`
        );
    });

    it("checks the records without reading their content, when the reader can", async () => {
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
            find: async () => [],
            readForCheck: async ({ after }) => {
                const record = TenantDataRecord.single(groups, after ?? "first", {});
                return TenantDataPage.empty<object>().withMore([record], after ? null : "last");
            }
        });
        target.registerInstance(TenantDataConflictFinder, {
            kind: groups,
            find: async records => {
                found.push(...records.map(record => record.key));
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
        // The content on the target is compared with what was copied, not with the source.
        expect(new Set(reads)).toEqual(new Set(["copy"]));
        expect(written).toEqual(["a", "b", "c"]);
    });

    it("shows how far it is, with the reader's own count when it has one", async () => {
        const reader = source.resolve(TenantDataReader);
        reader.count = async ({ after }) => {
            return after === null ? { count: 3, next: "more" } : { count: 1, next: null };
        };
        const progress: object[] = [];
        await copy({
            afterBatch: async checkpoint => {
                if (checkpoint.stage === "copy" || checkpoint.stage === "verify") {
                    const [groups] = TenantCopyProgress.from(checkpoint).toData();
                    progress.push([groups.done, groups.total]);
                }
                return "continue";
            }
        });

        // One of them was deleted after they were counted.
        expect(progress.slice(0, 4)).toEqual([
            [0, 4],
            [1, 4],
            [2, 4],
            [3, 4]
        ]);
        expect(progress.at(-1)).toEqual([3, 3]);
    });

    /* The kinds and their totals at every checkpoint of a stage. */
    const totalsAt = async (wanted: TenantCopier.Checkpoint["stage"]) => {
        const totals: (number | null)[][] = [];
        await copy({
            afterBatch: async checkpoint => {
                if (checkpoint.stage === wanted) {
                    const progress = TenantCopyProgress.from(checkpoint).toData();
                    totals.push(progress.map(({ total }) => total));
                }
                return "continue";
            }
        });
        return totals;
    };

    it("doesn't count again what it has listed for the check", async () => {
        const reader = source.resolve(TenantDataReader);
        const count = vi.fn(async () => ({ count: 3, next: null }));
        reader.count = count;
        expect((await totalsAt("copy"))[0]).toEqual([3]);
        expect(count).toHaveBeenCalledTimes(1);

        target.registerInstance(TenantDataConflictFinder, { kind: groups, find: async () => [] });
        readLogins("ann", "bob");
        expect((await totalsAt("copy"))[0]).toEqual([3, 2]);
        expect(count).toHaveBeenCalledTimes(1);
    });

    it("shows only what is done of a kind that can't be counted, until all is copied", async () => {
        source.resolve(TenantDataReader).count = async () => ({ count: null, next: null });

        const whileCopying = await totalsAt("copy");

        expect(whileCopying.length).toBeGreaterThan(1);
        expect(whileCopying.flat().every(total => total === null)).toBe(true);
        expect((await totalsAt("verify"))[0]).toEqual([3]);
    });

    it("compares who has access from the start again when it was interrupted there", async () => {
        readLogins("ann");
        const teams = TenantDataKind.create({ id: "teams", label: "teams", decidesAccess: true });
        source.registerInstance(TenantDataReader, {
            kind: teams,
            read: async () => TenantDataPage.empty(),
            find: async () => []
        });
        target.registerInstance(TenantDataWriter, {
            ...target.resolveAll(TenantDataWriter)[1],
            kind: teams,
            catchUp: async () => {
                calls.push("catch up teams");
            }
        });
        const { value } = await copy({
            afterBatch: async ({ stage, place }) => {
                return stage === "access" && place.at ? "stop" : "continue";
            }
        });
        const from = value.checkpoint!;
        const ofAccess = () => calls.splice(0).filter(call => call.startsWith("catch up"));
        const first = ofAccess();
        expect(first).toHaveLength(1);

        await copy({ from });
        const rest = ofAccess();
        expect(rest).toHaveLength(1);
        expect(rest).not.toEqual(first);

        vi.useFakeTimers({ now: Date.now() + 3 * 60_000, toFake: ["Date"] });
        try {
            await copy({ from });
        } finally {
            vi.useRealTimers();
        }
        expect(ofAccess()).toEqual([...first, ...rest]);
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
            },
            find: async () => []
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
        expect(from!.totals).toEqual([{ kind: "groups", label: "groups", count: 3 }]);
        expect(stages).toEqual([
            "check",
            "check",
            "count",
            "copy",
            "copy",
            "copy",
            "copy",
            "verify",
            "verify",
            "report",
            "report",
            "report",
            "access"
        ]);
    });
});
