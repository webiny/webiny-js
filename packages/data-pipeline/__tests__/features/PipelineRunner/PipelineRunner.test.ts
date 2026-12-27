import { describe, it, expect, vi } from "vitest";
import { Filter } from "~/index.js";
import type { Commands } from "~/index.js";
import { PipelineRunner } from "~/index.js";
import type { Processor } from "~/index.js";
import { PutRecord } from "~/index.js";
import { RecordDisposition } from "~/index.js";
import { FakeHook } from "~tests/domain/pipeline/fixtures/FakeHook.js";
import type { FakeRecord } from "~tests/domain/pipeline/fixtures/types.js";
import { createRunnerSetup } from "./createRunnerSetup.js";

const createRecords = (...types: string[]): FakeRecord[] => {
    return types.map((type, index) => ({ id: `r${index + 1}`, type }));
};

const isType = (type: string) => Filter.create<FakeRecord>(record => record.type === type);

describe("PipelineRunner.register()", () => {
    it("gives each caller a runner of its own", () => {
        const { container, runner, createBuilder } = createRunnerSetup();
        runner.register(createBuilder("same").build());

        const other = container.resolve(PipelineRunner);

        expect(() => other.register(createBuilder("same").build())).not.toThrow();
    });

    it("returns the runner for chaining and takes several pipelines", () => {
        const { runner, createBuilder } = createRunnerSetup();
        expect(runner.register(createBuilder("a").build(), createBuilder("b").build())).toBe(
            runner
        );
    });

    it("throws on a duplicate name, in one call and across calls", () => {
        const { runner, createBuilder } = createRunnerSetup();
        const first = createBuilder("dup").build();
        const second = createBuilder("dup").build();

        expect(() => runner.register(first, second)).toThrow(/already registered/);
        expect(() => runner.register(second)).toThrow(/already registered/);
    });

    it("refuses a name that could be the id of two pipelines sharing a scan", () => {
        const { runner, createBuilder } = createRunnerSetup();
        expect(() => runner.register(createBuilder("a+b").build())).toThrow(
            /"a\+b" can't contain "\+"/
        );
    });
});

describe("PipelineRunner.run()", () => {
    it("finishes with nothing when no pipelines are registered", async () => {
        const { runner } = createRunnerSetup();
        await expect(runner.run()).resolves.toEqual({
            checkpoint: null,
            stats: { transferred: {}, blackholed: {}, unmatched: {} }
        });
    });

    it("writes the record onEnd emits, once per matched record", async () => {
        const { runner, processor, createBuilder } = createRunnerSetup(createRecords("foo", "foo"));
        runner.register(createBuilder("p").build());
        await runner.run();

        expect(processor.executed).toHaveLength(1);
        expect(processor.writtenIds).toEqual(["r1", "r2"]);
    });

    it("writes what transformers changed or replaced, and leaves the scanned record alone", async () => {
        const { runner, processor, scanner, createBuilder } = createRunnerSetup(
            createRecords("foo")
        );
        const originals: string[] = [];
        runner.register(
            createBuilder("p")
                .use(ctx => {
                    ctx.record.type = "changed";
                })
                .use(ctx => ctx.replace({ ...ctx.record, id: `${ctx.record.type}-id` }))
                .use(ctx => {
                    originals.push(ctx.original.type);
                })
                .build()
        );
        await runner.run();

        expect(processor.writtenIds).toEqual(["changed-id"]);
        expect(originals).toEqual(["foo"]);
        expect(scanner.records).toEqual([{ id: "r1", type: "foo" }]);
    });

    it("clones the original only for a record whose transformer reads it, and only once", async () => {
        const { runner, createBuilder } = createRunnerSetup(createRecords("foo", "bar"));
        const originals: Readonly<FakeRecord>[] = [];
        runner.register(
            createBuilder("foo").filter(isType("foo")).build(),
            createBuilder("bar")
                .filter(isType("bar"))
                .use(ctx => {
                    originals.push(ctx.original, ctx.original);
                })
                .build()
        );

        const clone = vi.spyOn(globalThis, "structuredClone");
        try {
            await runner.run();
            // One `ctx.record` for each of the two records, and one `ctx.original`.
            expect(clone).toHaveBeenCalledTimes(3);
        } finally {
            clone.mockRestore();
        }

        expect(originals[0]).toEqual({ id: "r2", type: "bar" });
        expect(originals[1]).toBe(originals[0]);
        expect(Object.isFrozen(originals[0])).toBe(true);
    });

    it("writes the commands of pipelines sharing a processor in one execute() call", async () => {
        const { runner, processor, createBuilder } = createRunnerSetup(
            createRecords("foo", "bar", "foo")
        );
        const emit = PutRecord.create({ table: "target-table", record: { id: "extra" } });
        runner.register(
            createBuilder("foo")
                .filter(isType("foo"))
                .use(ctx => ctx.addCommand(emit))
                .build(),
            createBuilder("bar")
                .filter(isType("bar"))
                .use(ctx => ctx.addCommand(emit))
                .build()
        );
        await runner.run();

        expect(processor.executed).toHaveLength(1);
        expect(processor.executed[0].size()).toBe(6);
    });

    it("gives a processor only the commands of its own pipelines", async () => {
        const { runner, processor, createBuilder } = createRunnerSetup(
            createRecords("foo", "bar", "foo")
        );
        const other = createRunnerSetup().processor;
        runner.register(
            createBuilder("foo").filter(isType("foo")).build(),
            createBuilder("bar", { processors: [other] })
                .filter(isType("bar"))
                .build()
        );
        await runner.run();

        expect(processor.writtenIds).toEqual(["r1", "r3"]);
        expect(other.writtenIds).toEqual(["r2"]);
    });

    it("gives a record to the first pipeline that accepts it", async () => {
        const { runner, transferredLog, createBuilder } = createRunnerSetup(createRecords("foo"));
        runner.register(createBuilder("a").build(), createBuilder("b").build());
        const { stats } = await runner.run();

        expect(stats.transferred).toEqual({ a: 1 });
        expect(transferredLog.entries).toEqual([
            { record: { id: "r1", type: "foo" }, pipelineName: "a" }
        ]);
    });

    it("scans once per scanner, in registration order", async () => {
        const { runner, scanner, createBuilder } = createRunnerSetup(createRecords("foo"));
        const other = createRunnerSetup([{ id: "other", type: "foo" }]).scanner;
        runner.register(
            createBuilder("a").build(),
            createBuilder("b", { scanner: other }).build(),
            createBuilder("c").build()
        );
        const { stats } = await runner.run();

        expect(scanner.scanned).toEqual(["r1"]);
        expect(stats.transferred).toEqual({ a: 1, b: 1 });
    });

    it("propagates what a scanner throws", async () => {
        const { runner, scanner, createBuilder } = createRunnerSetup();
        scanner.scan = async function* () {
            throw new Error("scanner-boom");
        };
        runner.register(createBuilder("p").build());

        await expect(runner.run()).rejects.toThrow("scanner-boom");
    });

    it("refuses two processors that add the same helper", async () => {
        const { runner, processor, createBuilder } = createRunnerSetup(createRecords("foo"));
        const other: Processor.Interface<any, any> = {
            extendContext: () => ({ putRecord: () => {} }),
            execute: async () => {}
        };
        runner.register(createBuilder("p", { processors: [processor, other] }).build());

        await expect(runner.run()).rejects.toThrow(/two processors of "p" add "putRecord"/);
        expect(processor.executed).toEqual([]);
    });

    it("runs afterShard once per shard, however many batches it had", async () => {
        const { runner, scanner, processor, createBuilder } = createRunnerSetup(
            createRecords("a", "a", "a", "a", "a")
        );
        scanner.shardSize = 3;
        runner.register(createBuilder("p").build());
        await runner.run({ flushEvery: 2 });

        expect(processor.afterShardCalls).toEqual([
            { segment: 0, totalSegments: 2 },
            { segment: 1, totalSegments: 2 }
        ]);
    });
});

describe("PipelineRunner — records nothing was written for", () => {
    it("reports unmatched records in the stats, the log and the dropped record log", async () => {
        const { runner, logger, droppedLog, createBuilder } = createRunnerSetup(
            createRecords("foo", "miss", "miss")
        );
        runner.register(createBuilder("foo").filter(isType("foo")).build());
        const { stats } = await runner.run();

        expect(stats).toEqual({ transferred: { foo: 1 }, blackholed: {}, unmatched: { miss: 2 } });
        expect(logger.messages("warn")).toEqual([
            'Unmatched record in "foo": miss r2',
            'Unmatched record in "foo": miss r3'
        ]);
        expect(droppedLog.entries).toEqual([
            {
                record: { id: "r2", type: "miss" },
                disposition: new RecordDisposition.Unmatched("miss")
            },
            {
                record: { id: "r3", type: "miss" },
                disposition: new RecordDisposition.Unmatched("miss")
            }
        ]);
    });

    it("counts unmatched records of a scanner that can't describe them", async () => {
        const { runner, scanner, createBuilder } = createRunnerSetup(createRecords("miss"));
        Object.assign(scanner, { describe: undefined });
        runner.register(createBuilder("foo").filter(isType("foo")).build());
        const { stats } = await runner.run();

        expect(stats.unmatched).toEqual({ unknown: 1 });
    });

    it("runs a blackhole pipeline's transformers and writes nothing of it", async () => {
        const { runner, processor, droppedLog, createBuilder } = createRunnerSetup(
            createRecords("foo", "bar")
        );
        const observed: string[] = [];
        runner.register(
            createBuilder("observe")
                .filter(isType("foo"))
                .use(ctx => {
                    observed.push(ctx.record.id);
                })
                .blackhole()
                .build(),
            createBuilder("write").build()
        );
        const { stats } = await runner.run();

        expect(observed).toEqual(["r1"]);
        expect(processor.writtenIds).toEqual(["r2"]);
        expect(stats).toEqual({
            transferred: { write: 1 },
            blackholed: { observe: 1 },
            unmatched: {}
        });
        expect(droppedLog.entries).toEqual([
            {
                record: { id: "r1", type: "foo" },
                disposition: new RecordDisposition.Blackholed("observe")
            }
        ]);
    });

    it("writes nothing for a record a transformer blackholes", async () => {
        const { runner, processor, createBuilder } = createRunnerSetup(createRecords("foo", "bar"));
        const blackholeFoo = createBuilder("p").use(ctx => {
            if (ctx.record.type === "foo") {
                ctx.blackhole();
            }
        });
        runner.register(blackholeFoo.build());
        const { stats } = await runner.run();

        expect(processor.writtenIds).toEqual(["r2"]);
        expect(stats.blackholed).toEqual({ p: 1 });
    });

    it("logs a summary of each shard", async () => {
        const { runner, logger, createBuilder } = createRunnerSetup(
            createRecords("foo", "bar", "foo")
        );
        runner.register(createBuilder("only-foo").filter(isType("foo")).build());
        await runner.run();

        expect(logger.messages("info")[0]).toBe(
            "[only-foo shard 1/1] scanned 3, transferred 2 (only-foo=2), blackholed 0, unmatched 1 (bar=1)"
        );
    });

    it("warns once about a command key no processor claims", async () => {
        const { runner, logger, createBuilder } = createRunnerSetup(createRecords("foo", "foo"));
        runner.register(
            createBuilder("p")
                .use(ctx => ctx.addCommand({ key: "orphan-key" }))
                .build()
        );
        await runner.run({ flushEvery: 1 });

        expect(logger.messages("warn")).toEqual([
            'PipelineRunner: command key "orphan-key" was emitted but no processor claimed it.'
        ]);
    });

    it("warns about a key only a processor of another pipeline claims", async () => {
        const { runner, logger, createBuilder } = createRunnerSetup(createRecords("foo", "bar"));
        const copier: Processor.Interface<any, any> = {
            execute: async commands => {
                commands.get("copy");
            }
        };
        const copy = { key: "copy" };
        runner.register(
            createBuilder("foo")
                .filter(isType("foo"))
                .use(ctx => ctx.addCommand(copy))
                .build(),
            createBuilder("bar", { processors: [copier] })
                .use(ctx => ctx.addCommand(copy))
                .build()
        );
        await runner.run();

        expect(logger.messages("warn")).toEqual([
            'PipelineRunner: command key "copy" was emitted but no processor claimed it.'
        ]);
    });

    it("doesn't warn when one of several processors claims the commands", async () => {
        const { runner, logger, processor, createBuilder } = createRunnerSetup(
            createRecords("foo")
        );
        const secondary: Processor.Interface<any, any> = {
            extendContext: () => ({ label: () => "secondary" }),
            execute: async (_commands: Commands) => {}
        };
        runner.register(createBuilder("p", { processors: [processor, secondary] }).build());
        await runner.run();

        expect(logger.messages("warn")).toEqual([]);
    });
});

describe("PipelineRunner — hooks", () => {
    it("runs before-hooks in order before the scan, and after-hooks in reverse after it", async () => {
        const { runner, scanner, createBuilder } = createRunnerSetup(createRecords("foo"));
        const timeline: string[] = [];
        const listShards = scanner.listShards.bind(scanner);
        scanner.listShards = async () => {
            timeline.push("scan");
            return listShards();
        };
        runner.register(
            createBuilder("p")
                .beforeExecuteCommands(new FakeHook("before-1", timeline))
                .beforeExecuteCommands(new FakeHook("before-2", timeline))
                .afterExecuteCommands(new FakeHook("after-1", timeline))
                .afterExecuteCommands(new FakeHook("after-2", timeline))
                .build()
        );
        await runner.run();

        expect(timeline).toEqual(["before-1", "before-2", "scan", "after-2", "after-1"]);
    });

    it("runs a hook that pipelines of one scan share once, with the run and the group", async () => {
        const { runner, createBuilder } = createRunnerSetup(createRecords("foo"));
        const hook = new FakeHook();
        runner.register(
            createBuilder("a").beforeExecuteCommands(hook).build(),
            createBuilder("b").beforeExecuteCommands(hook).build()
        );
        await runner.run();

        expect(hook.calls).toEqual([{ runId: expect.any(String), mergeGroupId: "a+b" }]);
    });

    it("skips after-hooks when a shard throws", async () => {
        const { runner, scanner, createBuilder } = createRunnerSetup();
        const timeline: string[] = [];
        scanner.scan = async function* () {
            throw new Error("scanner-boom");
        };
        runner.register(
            createBuilder("p")
                .beforeExecuteCommands(new FakeHook("before", timeline))
                .afterExecuteCommands(new FakeHook("after", timeline))
                .build()
        );

        await expect(runner.run()).rejects.toThrow("scanner-boom");
        expect(timeline).toEqual(["before"]);
    });
});

describe("PipelineRunner — batches", () => {
    const batchSizes = async (recordCount: number, flushEvery?: number) => {
        const types = Array.from({ length: recordCount }, () => "foo");
        const { runner, processor, createBuilder } = createRunnerSetup(createRecords(...types));
        runner.register(createBuilder("p").build());
        await runner.run({ flushEvery });
        return processor.executed.map(commands => commands.size());
    };

    it("writes every `flushEvery` records, and the rest at the end", async () => {
        expect(await batchSizes(5, 2)).toEqual([2, 2, 1]);
        expect(await batchSizes(4, 2)).toEqual([2, 2]);
    });

    it("writes 500 records at a time by default", async () => {
        expect(await batchSizes(501)).toEqual([500, 1]);
    });

    it("calls execute() once for an empty shard", async () => {
        expect(await batchSizes(0, 2)).toEqual([0]);
    });

    it("refuses a `flushEvery` that would never write", async () => {
        await expect(batchSizes(1, 0)).rejects.toThrow(/flushEvery/);
    });

    it("writes a batch earlier once its records are as large as `maxBatchBytes`", async () => {
        const { runner, scanner, processor, createBuilder } = createRunnerSetup(
            createRecords("a", "a", "large", "a", "a", "a", "a")
        );
        Object.assign(scanner, { sizeOf: ({ type }: { type: string }) => (type === "a" ? 1 : 9) });
        runner.register(createBuilder("p").build());
        await runner.run({ flushEvery: 3, maxBatchBytes: 2 });

        expect(processor.executed.map(commands => commands.size())).toEqual([2, 1, 2, 2]);
    });

    it("flushes the record logs with every batch", async () => {
        const { runner, droppedLog, transferredLog, createBuilder } = createRunnerSetup(
            createRecords("a", "a", "a")
        );
        runner.register(createBuilder("p").build());
        await runner.run({ flushEvery: 2 });

        expect(droppedLog.flushedSegments).toEqual([0, 0]);
        expect(transferredLog.flushedSegments).toEqual([0, 0]);
    });
});
