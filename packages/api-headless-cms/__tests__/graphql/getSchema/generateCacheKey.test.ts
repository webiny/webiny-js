import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsModel } from "~/types/index.js";
import { generateCacheKey } from "~/graphql/getSchema/generateCacheKey.js";

const createCodeModel = (values: Partial<CmsModel>): CmsModel => {
    const model: Partial<CmsModel> = {
        modelId: "article",
        singularApiName: "Article",
        pluralApiName: "Articles",
        fields: [],
        ...values
    };
    return model as CmsModel;
};

describe("CMS schema cache key", () => {
    it("should change when a code-defined model changes, but not when it is only created again", async () => {
        const field = { id: "title", fieldId: "title", type: "text" } as CmsModel["fields"][number];
        const key = await generateCacheKey({
            models: [createCodeModel({ createdOn: "2026-01-01T00:00:00.000Z" })],
            factoryCount: 1
        });
        const recreated = await generateCacheKey({
            models: [createCodeModel({ createdOn: "2026-01-02T00:00:00.000Z" })],
            factoryCount: 1
        });
        const changed = await generateCacheKey({
            models: [createCodeModel({ fields: [field] })],
            factoryCount: 1
        });

        expect(recreated).toBe(key);
        expect(changed).not.toBe(key);
    });

    it("should change when a schema factory is added", async () => {
        const models = [createCodeModel({})];
        const key = await generateCacheKey({ models, factoryCount: 1 });

        expect(await generateCacheKey({ models, factoryCount: 2 })).not.toBe(key);
    });
});
