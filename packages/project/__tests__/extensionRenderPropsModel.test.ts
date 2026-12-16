import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ExtensionRenderPropsModel } from "~/defineExtension/models/ExtensionRenderPropsModel.js";

const from = (schema: z.ZodTypeAny, props: Record<string, unknown>) => {
    return ExtensionRenderPropsModel.from(schema, props, props);
};

describe("ExtensionRenderPropsModel parsing", () => {
    // A run in async mode leaves the classic API's sync transforms sync.
    it("parses a schema with a sync transform synchronously", () => {
        const model = from(z.object({ src: z.string().transform(v => v.toUpperCase()) }), {
            src: "a.ts"
        });

        expect(model.isReady()).toBe(true);
        expect(model.toProps()).toEqual({ src: "A.TS" });
    });

    it("parses a schema with an async refinement asynchronously, running it once", async () => {
        let runs = 0;
        const model = from(
            z.object({
                src: z
                    .string()
                    .refine(async () => {
                        runs++;
                        return true;
                    })
                    .transform(v => v.toUpperCase())
            }),
            { src: "a.ts" }
        );

        expect(model.isReady()).toBe(false);
        await expect(model.resolve()).resolves.toEqual({ src: "A.TS" });
        expect(runs).toBe(1);
    });

    it("parses a schema with an async transform", async () => {
        const model = from(z.object({ src: z.string().transform(async v => v.toUpperCase()) }), {
            src: "a.ts"
        });

        expect(model.isReady()).toBe(false);
        await expect(model.resolve()).resolves.toEqual({ src: "A.TS" });
    });

    it("parses a schema with an async transform after an async refinement", async () => {
        const model = from(
            z.object({
                src: z
                    .string()
                    .refine(async v => v.endsWith(".ts"))
                    .transform(async v => v.toUpperCase())
            }),
            { src: "a.ts" }
        );

        await expect(model.resolve()).resolves.toEqual({ src: "A.TS" });
    });
});

describe("ExtensionRenderPropsModel.isFor", () => {
    const schema = z.object({}).passthrough();

    it("matches props with plain objects and arrays of the same values", () => {
        const model = from(schema, { items: ["a", { b: 1 }], options: { deep: [1, 2] }, n: 1 });

        expect(model.isFor({ items: ["a", { b: 1 }], options: { deep: [1, 2] }, n: 1 })).toBe(true);
    });

    it("doesn't match props with different values", () => {
        const model = from(schema, { items: ["a"], options: { deep: [1, 2] } });

        expect(model.isFor({ items: ["b"], options: { deep: [1, 2] } })).toBe(false);
        expect(model.isFor({ items: ["a"], options: { deep: [1, 3] } })).toBe(false);
        expect(model.isFor({ items: ["a"] })).toBe(false);
        expect(model.isFor({ items: ["a"], options: { deep: [1, 2] }, extra: 1 })).toBe(false);
    });

    it("compares other objects by identity", () => {
        const date = new Date(0);
        const model = from(schema, { date });

        expect(model.isFor({ date })).toBe(true);
        expect(model.isFor({ date: new Date(0) })).toBe(false);
    });
});
