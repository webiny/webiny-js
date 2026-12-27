import { describe, it, expect } from "vitest";
import { Filter } from "~/index.js";
import { Pipeline } from "~/index.js";
import { PipelineBuilder } from "~/index.js";
import type { Processor } from "~/index.js";
import type { Transformer } from "~/index.js";
import type { FakeContext } from "./fixtures/types.js";
import type { FakeRecord } from "./fixtures/types.js";
import type { FakeShard } from "./fixtures/types.js";
import { FakeHook } from "./fixtures/FakeHook.js";
import { FakeProcessor } from "./fixtures/FakeProcessor.js";
import { FakeScanner } from "./fixtures/FakeScanner.js";
import { tagTransformer } from "./fixtures/tagTransformer.js";

const hook = new FakeHook();
const fakeProcessor = new FakeProcessor();
const fakeScanner = new FakeScanner();

function makeBuilder(
    name: string,
    processors: readonly Processor.Interface<any, any>[] = [fakeProcessor]
): PipelineBuilder<FakeRecord, FakeContext, FakeShard> {
    return new PipelineBuilder<FakeRecord, FakeContext, FakeShard>({
        name,
        scanner: fakeScanner,
        processors
    });
}

describe("PipelineBuilder — construction and build()", () => {
    it("produces a Pipeline with the configured name, scanner, processors, and filter", () => {
        const matchAll = Filter.create<FakeRecord>(() => true);

        const pipeline = makeBuilder("basic").filter(matchAll).build();

        expect(pipeline).toBeInstanceOf(Pipeline);
        expect(pipeline.name).toBe("basic");
        expect(pipeline.scanner).toBe(fakeScanner);
        expect(pipeline.processors).toEqual([fakeProcessor]);
        expect(pipeline.beforeHooks).toEqual([]);
        expect(pipeline.afterHooks).toEqual([]);
        expect(pipeline.hasFilter).toBe(true);
    });

    it("throws when name is empty", () => {
        expect(() => makeBuilder("")).toThrow(/name/i);
    });

    it("throws when name is whitespace-only", () => {
        expect(() => makeBuilder("   ")).toThrow(/name/i);
    });

    it("builds a pipeline that accepts every record when .filter() was never called (pure-passthrough)", async () => {
        const pipeline = makeBuilder("no-filter").build();

        expect(pipeline.hasFilter).toBe(false);
        expect(await pipeline.accepts({ id: "r1", type: "anything" })).toBe(true);
        expect(await pipeline.accepts({ id: "r2", type: "else" })).toBe(true);
    });
});

describe("PipelineBuilder.filter() — extended rules", () => {
    it("accepts a single Filter and routes records correctly via accepts()", async () => {
        const isFoo = Filter.create<FakeRecord>(r => r.type === "foo");

        const pipeline = makeBuilder("single-filter").filter(isFoo).build();

        expect(pipeline.hasFilter).toBe(true);
        expect(await pipeline.accepts({ id: "a", type: "foo" })).toBe(true);
        expect(await pipeline.accepts({ id: "b", type: "bar" })).toBe(false);
    });

    it("AND-combines multiple filters via chained .filter() calls in declaration order", async () => {
        const isFoo = Filter.create<FakeRecord>(r => r.type === "foo");
        const notDeleted = Filter.create<FakeRecord>(r => r.payload?.deleted !== true);

        const pipeline = makeBuilder("chained-filters").filter(isFoo).filter(notDeleted).build();

        expect(await pipeline.accepts({ id: "a", type: "foo" })).toBe(true);
        expect(await pipeline.accepts({ id: "b", type: "bar" })).toBe(false);
        expect(await pipeline.accepts({ id: "c", type: "foo", payload: { deleted: true } })).toBe(
            false
        );
    });

    it("accumulates filters across multiple .filter() calls (declaration order)", async () => {
        const seen: string[] = [];
        const filterA = Filter.create<FakeRecord>(() => {
            seen.push("a");
            return true;
        });
        const filterB = Filter.create<FakeRecord>(() => {
            seen.push("b");
            return true;
        });

        const pipeline = makeBuilder("accumulate").filter(filterA).filter(filterB).build();

        expect(pipeline.hasFilter).toBe(true);
        expect(await pipeline.accepts({ id: "r1", type: "x" })).toBe(true);
        expect(seen).toEqual(["a", "b"]);
    });

    it("preserves transformer insertion order regardless of where .filter() calls appear", async () => {
        const t1 = (() => undefined) as Transformer.Interface<FakeContext>;
        const t2 = (() => undefined) as Transformer.Interface<FakeContext>;
        const t3 = (() => undefined) as Transformer.Interface<FakeContext>;
        const filterA = Filter.create<FakeRecord>(() => true);
        const filterB = Filter.create<FakeRecord>(() => true);

        const pipeline = makeBuilder("interleaved")
            .use(t1)
            .filter(filterA)
            .use(t2)
            .filter(filterB)
            .use(t3)
            .build();

        expect(pipeline.transformerFns).toEqual([t1, t2, t3]);
        expect(pipeline.hasFilter).toBe(true);
        expect(await pipeline.accepts({ id: "r", type: "x" })).toBe(true);
    });
});

describe("PipelineBuilder.use()", () => {
    it("chains the same transformer function twice and exposes both via transformerFns", () => {
        const matchAll = Filter.create<FakeRecord>(() => true);

        const pipeline = makeBuilder("with-transformers")
            .filter(matchAll)
            .use(tagTransformer)
            .use(tagTransformer)
            .build();

        expect(pipeline.transformerFns).toHaveLength(2);
        expect(pipeline.transformerFns[0]).toBe(tagTransformer);
        expect(pipeline.transformerFns[1]).toBe(tagTransformer);
    });

    it("returns the builder for chaining", () => {
        const builder = makeBuilder("chain");
        expect(builder.use(tagTransformer)).toBe(builder);
    });

    it("accepts an array of transformers and appends them in order", () => {
        const t1 = (() => undefined) as Transformer.Interface<FakeContext>;
        const t2 = (() => undefined) as Transformer.Interface<FakeContext>;
        const t3 = (() => undefined) as Transformer.Interface<FakeContext>;
        const stack = [t1, t2, t3] as const;

        const pipeline = makeBuilder("array-stack").use(stack).build();

        expect(pipeline.transformerFns).toEqual([t1, t2, t3]);
    });

    it("treats an empty array as a no-op", () => {
        const pipeline = makeBuilder("empty-array").use([]).build();
        expect(pipeline.transformerFns).toHaveLength(0);
    });

    it("supports mixing single and array calls, preserving insertion order", () => {
        const t1 = (() => undefined) as Transformer.Interface<FakeContext>;
        const t2 = (() => undefined) as Transformer.Interface<FakeContext>;
        const t3 = (() => undefined) as Transformer.Interface<FakeContext>;
        const t4 = (() => undefined) as Transformer.Interface<FakeContext>;

        const pipeline = makeBuilder("mixed").use(t1).use([t2, t3]).use(t4).build();

        expect(pipeline.transformerFns).toEqual([t1, t2, t3, t4]);
    });
});

describe("PipelineBuilder — hook registration", () => {
    it("registers before-hooks in declaration order", () => {
        const matchAll = Filter.create<FakeRecord>(() => true);
        const pipeline = makeBuilder("before-hooks")
            .filter(matchAll)
            .beforeExecuteCommands(hook)
            .beforeExecuteCommands(hook)
            .build();

        expect(pipeline.beforeHooks).toHaveLength(2);
        expect(pipeline.beforeHooks[0]).toBe(hook);
        expect(pipeline.beforeHooks[1]).toBe(hook);
    });

    it("registers after-hooks in declaration order", () => {
        const matchAll = Filter.create<FakeRecord>(() => true);
        const pipeline = makeBuilder("after-hooks")
            .filter(matchAll)
            .afterExecuteCommands(hook)
            .afterExecuteCommands(hook)
            .build();

        expect(pipeline.afterHooks).toHaveLength(2);
    });

    it("keeps before and after hook lists independent", () => {
        const matchAll = Filter.create<FakeRecord>(() => true);
        const pipeline = makeBuilder("mixed-hooks")
            .filter(matchAll)
            .beforeExecuteCommands(hook)
            .afterExecuteCommands(hook)
            .afterExecuteCommands(hook)
            .build();

        expect(pipeline.beforeHooks).toHaveLength(1);
        expect(pipeline.afterHooks).toHaveLength(2);
    });
});
