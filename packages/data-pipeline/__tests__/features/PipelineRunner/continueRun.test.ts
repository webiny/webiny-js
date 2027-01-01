import { describe, it, expect } from "vitest";
import { Filter } from "~/index.js";
import type { PipelineRunner } from "~/index.js";
import type { Commands } from "~/index.js";
import { FakeHook } from "~tests/domain/pipeline/fixtures/FakeHook.js";
import type { FakeRecord } from "~tests/domain/pipeline/fixtures/types.js";
import { createRunnerSetup } from "./createRunnerSetup.js";

const createRecords = (prefix: string, count: number): FakeRecord[] => {
    return Array.from({ length: count }, (_, index) => ({ id: `${prefix}${index}`, type: "foo" }));
};

/* Two scans of several shards each, with records nothing matches, and a hook around each scan. */
const createRunInProcess = () => {
    const setup = createRunnerSetup(createRecords("a", 7));
    const { scanner: other } = createRunnerSetup(createRecords("b", 5));
    setup.scanner.shardSize = 3;
    setup.scanner.records[4].type = "miss";
    other.shardSize = 4;

    const timeline: string[] = [];
    const isKnown = Filter.create<FakeRecord>(record => record.type !== "miss");
    setup.runner.register(
        setup
            .createBuilder("first")
            .filter(isKnown)
            .beforeExecuteCommands(new FakeHook("before first", timeline))
            .afterExecuteCommands(new FakeHook("after first", timeline))
            .build(),
        setup
            .createBuilder("second", { scanner: other })
            .beforeExecuteCommands(new FakeHook("before second", timeline))
            .afterExecuteCommands(new FakeHook("after second", timeline))
            .build()
    );
    return { ...setup, other, timeline };
};

/* What a task does between two Lambda runs. */
const saveAndLoad = (checkpoint: PipelineRunner.Checkpoint): PipelineRunner.Checkpoint => {
    return JSON.parse(JSON.stringify(checkpoint));
};

/* More than any case needs, so a run that makes no progress fails instead of looping. */
const MAX_RUNS = 30;

const ALL_HOOKS = ["before first", "after first", "before second", "after second"];

describe("PipelineRunner — a run that stops and continues", () => {
    it.each([1, 2, 3, 100])(
        "stopped after every batch of %i, it writes what one run writes",
        async flushEvery => {
            const uninterrupted = createRunInProcess();
            const expected = await uninterrupted.runner.run({ flushEvery });

            const written: unknown[] = [];
            const timeline: string[] = [];
            const afterShardCalls: unknown[] = [];
            const runIds = new Set<string>();
            let from: PipelineRunner.Checkpoint | undefined;
            let result: PipelineRunner.RunResult;
            let runs = 0;
            do {
                const process = createRunInProcess();
                result = await process.runner.run({
                    from,
                    flushEvery,
                    afterBatch: async () => "stop"
                });
                runs++;
                written.push(...process.processor.writtenIds);
                timeline.push(...process.timeline);
                afterShardCalls.push(...process.processor.afterShardCalls);
                if (result.checkpoint) {
                    from = saveAndLoad(result.checkpoint);
                    runIds.add(from.runId);
                }
            } while (result.checkpoint && runs < MAX_RUNS);

            expect(result.checkpoint).toBeNull();
            expect(runs).toBeGreaterThan(4);
            expect(written).toEqual(uninterrupted.processor.writtenIds);
            expect(result.stats).toEqual(expected.stats);
            expect(result.stats).toEqual({
                transferred: { first: 6, second: 5 },
                blackholed: {},
                unmatched: { miss: 1 }
            });
            expect(timeline).toEqual(ALL_HOOKS);
            expect(afterShardCalls).toEqual(uninterrupted.processor.afterShardCalls);
            expect(runIds.size).toBe(1);
        }
    );

    it("goes on after `continue`, saving each place once its batch is written", async () => {
        const { runner, processor, droppedLog, timeline } = createRunInProcess();
        const places: unknown[] = [];

        const result = await runner.run({
            flushEvery: 2,
            afterBatch: async ({ mergeGroupId, shard }) => {
                places.push({
                    group: mergeGroupId,
                    segment: shard?.segment ?? null,
                    cursor: shard?.cursor ?? null,
                    written: processor.writtenIds.length,
                    logged: droppedLog.entries.length
                });
                return "continue";
            }
        });

        expect(result.checkpoint).toBeNull();
        expect(timeline).toEqual(ALL_HOOKS);
        expect(places).toEqual([
            { group: "first", segment: 0, cursor: "a1", written: 2, logged: 0 },
            { group: "first", segment: 1, cursor: null, written: 3, logged: 0 },
            { group: "first", segment: 1, cursor: "a4", written: 4, logged: 1 },
            { group: "first", segment: 2, cursor: null, written: 5, logged: 1 },
            { group: "second", segment: null, cursor: null, written: 6, logged: 1 },
            { group: "second", segment: 0, cursor: "b1", written: 8, logged: 1 },
            { group: "second", segment: 0, cursor: "b3", written: 10, logged: 1 },
            { group: "second", segment: 1, cursor: null, written: 10, logged: 1 }
        ]);
    });

    it("saves its place after a part of the source without records", async () => {
        const createGapRun = () => {
            const setup = createRunnerSetup(createRecords("a", 6));
            [0, 1, 3, 5].forEach(index => (setup.scanner.records[index].type = "gap"));
            setup.runner.register(setup.createBuilder("first").build());
            return setup;
        };
        const cursors: unknown[] = [];
        const written: unknown[] = [];
        let from: PipelineRunner.Checkpoint | undefined;
        let result: PipelineRunner.RunResult;
        do {
            const { runner, processor } = createGapRun();
            result = await runner.run({ from, flushEvery: 100, afterBatch: async () => "stop" });
            written.push(...processor.writtenIds);
            if (result.checkpoint) {
                from = saveAndLoad(result.checkpoint);
                cursors.push(from.shard?.cursor);
            }
        } while (result.checkpoint && cursors.length < MAX_RUNS);

        expect(cursors).toEqual(["a0", "a1", "a3", "a5"]);
        expect(written).toEqual(["a2", "a4"]);
        expect(result.stats.transferred).toEqual({ first: 2 });
    });

    it("repeats only the batch that wasn't saved, after a crash", async () => {
        const crashed = createRunInProcess();
        let saved: PipelineRunner.Checkpoint | undefined;
        const execute = crashed.processor.execute.bind(crashed.processor);
        crashed.processor.execute = async (commands: Commands) => {
            if (crashed.processor.executed.length === 2) {
                throw new Error("connection lost");
            }
            await execute(commands);
        };
        const crash = crashed.runner.run({
            flushEvery: 2,
            afterBatch: async checkpoint => {
                saved = saveAndLoad(checkpoint);
                return "continue";
            }
        });
        await expect(crash).rejects.toThrow("connection lost");

        const continued = createRunInProcess();
        const { stats } = await continued.runner.run({ from: saved, flushEvery: 2 });

        expect(crashed.processor.writtenIds).toEqual(["a0", "a1", "a2"]);
        expect(continued.scanner.scanned).toEqual(["a3", "a4", "a5", "a6"]);
        expect(stats.transferred).toEqual({ first: 6, second: 5 });
        expect(stats.unmatched).toEqual({ miss: 1 });
    });

    it("stops between two parts of a before-hook's work, and starts the hook again", async () => {
        let left = 3;
        const runPart = async () => {
            const { runner, processor, createBuilder } = createRunnerSetup(createRecords("a", 1));
            const hook = {
                run: async () => (--left > 0 ? ("repeat" as const) : undefined)
            };
            runner.register(createBuilder("first").beforeExecuteCommands(hook).build());
            return { runner, processor };
        };

        const first = await runPart();
        const { checkpoint } = await first.runner.run({ afterBatch: async () => "stop" });
        expect(checkpoint).toMatchObject({ mergeGroupId: "first", shard: null });
        expect(left).toBe(2);
        expect(first.processor.executed).toEqual([]);

        const places: unknown[] = [];
        const second = await runPart();
        const result = await second.runner.run({
            from: saveAndLoad(checkpoint!),
            afterBatch: async ({ shard }) => {
                places.push(shard);
                return "continue";
            }
        });
        expect(result.checkpoint).toBeNull();
        expect(places).toEqual([null]);
        expect(left).toBe(0);
        expect(second.processor.writtenIds).toEqual(["a0"]);
    });

    it("refuses to save the place of a scanner without `cursorAfter`, before anything runs", async () => {
        const { runner, other, processor, timeline } = createRunInProcess();
        Object.assign(other, { cursorAfter: undefined });

        await expect(runner.run({ afterBatch: async () => "continue" })).rejects.toThrow(
            /scanner of "second" has no `cursorAfter`/
        );
        expect(timeline).toEqual([]);
        expect(processor.executed).toEqual([]);
    });

    it("refuses a place in pipelines that aren't registered, or in another list of shards", async () => {
        const { runner } = createRunInProcess();
        const { checkpoint } = await runner.run({ flushEvery: 2, afterBatch: async () => "stop" });
        const from = checkpoint!;

        const renamed = createRunInProcess();
        await expect(
            renamed.runner.run({ from: { ...from, mergeGroupId: "gone" } })
        ).rejects.toThrow(/can't continue from "gone"/);

        const resharded = createRunInProcess();
        resharded.scanner.shardSize = 100;
        await expect(resharded.runner.run({ from })).rejects.toThrow(
            /can't continue from "first": it had 3 shards, and now it has 1/
        );
        expect(resharded.processor.executed).toEqual([]);
    });
});
