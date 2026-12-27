import { describe, it, expect } from "vitest";
import { Filter } from "~/index.js";
import { Pipeline } from "~/index.js";
import type { PipelineConfig } from "~/index.js";
import type { FakeContext } from "./fixtures/types.js";
import type { FakeRecord } from "./fixtures/types.js";
import type { FakeShard } from "./fixtures/types.js";
import { FakeProcessor } from "./fixtures/FakeProcessor.js";
import { FakeScanner } from "./fixtures/FakeScanner.js";
import { tagTransformer } from "./fixtures/tagTransformer.js";

const fakeProcessor = new FakeProcessor();
const fakeScanner = new FakeScanner();

function baseConfig(
    overrides: Partial<PipelineConfig<FakeRecord, FakeContext, FakeShard>> = {}
): PipelineConfig<FakeRecord, FakeContext, FakeShard> {
    return {
        name: "test-pipeline",
        scanner: fakeScanner,
        processors: [fakeProcessor],
        filters: [],
        transformers: [],
        beforeHooks: [],
        afterHooks: [],
        ...overrides
    };
}

describe("Pipeline — construction + getters", () => {
    it("exposes name, scanner, processors, and empty hook lists", () => {
        const pipeline = new Pipeline<FakeRecord, FakeContext, FakeShard>(
            baseConfig({ name: "exposes-tokens", transformers: [tagTransformer] })
        );

        expect(pipeline.name).toBe("exposes-tokens");
        expect(pipeline.scanner).toBe(fakeScanner);
        expect(pipeline.processors).toEqual([fakeProcessor]);
        expect(pipeline.beforeHooks).toEqual([]);
        expect(pipeline.afterHooks).toEqual([]);
    });

    it("exposes transformerFns in registration order", () => {
        const pipeline = new Pipeline<FakeRecord, FakeContext, FakeShard>(
            baseConfig({ transformers: [tagTransformer, tagTransformer] })
        );

        expect(pipeline.transformerFns).toHaveLength(2);
        expect(pipeline.transformerFns[0]).toBe(tagTransformer);
        expect(pipeline.transformerFns[1]).toBe(tagTransformer);
    });

    it("reports hasFilter=false when filters array is empty", () => {
        const pipeline = new Pipeline<FakeRecord, FakeContext, FakeShard>(baseConfig());
        expect(pipeline.hasFilter).toBe(false);
    });

    it("reports hasFilter=true when at least one filter exists", () => {
        const filter = Filter.create<FakeRecord>(r => r.type === "foo");
        const pipeline = new Pipeline<FakeRecord, FakeContext, FakeShard>(
            baseConfig({ filters: [filter] })
        );
        expect(pipeline.hasFilter).toBe(true);
    });
});

describe("Pipeline.accepts()", () => {
    it("returns true when no filters are present", async () => {
        const pipeline = new Pipeline<FakeRecord, FakeContext, FakeShard>(baseConfig());
        expect(await pipeline.accepts({ id: "x", type: "foo" })).toBe(true);
    });

    it("returns true only when every filter passes", async () => {
        const isFoo = Filter.create<FakeRecord>(r => r.type === "foo");
        const notDeleted = Filter.create<FakeRecord>(r => r.payload?.deleted !== true);
        const pipeline = new Pipeline<FakeRecord, FakeContext, FakeShard>(
            baseConfig({ filters: [isFoo, notDeleted] })
        );

        expect(await pipeline.accepts({ id: "a", type: "foo" })).toBe(true);
        expect(await pipeline.accepts({ id: "b", type: "bar" })).toBe(false);
        expect(await pipeline.accepts({ id: "c", type: "foo", payload: { deleted: true } })).toBe(
            false
        );
    });

    it("short-circuits on first failing filter", async () => {
        const calls: string[] = [];
        const first = Filter.create<FakeRecord>(r => {
            calls.push(`first:${r.id}`);
            return false;
        });
        const second = Filter.create<FakeRecord>(r => {
            calls.push(`second:${r.id}`);
            return true;
        });
        const pipeline = new Pipeline<FakeRecord, FakeContext, FakeShard>(
            baseConfig({ filters: [first, second] })
        );

        expect(await pipeline.accepts({ id: "r1", type: "x" })).toBe(false);
        expect(calls).toEqual(["first:r1"]);
    });
});
