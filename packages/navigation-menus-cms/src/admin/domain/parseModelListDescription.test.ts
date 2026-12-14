import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { parseModelListDescription } from "./parseModelListDescription.js";

describe("parseModelListDescription", () => {
    it("reads the listed models", () => {
        const data = {
            models: [
                { modelId: "article", name: "Article" },
                { modelId: "product", name: "Product" }
            ]
        };

        expect(parseModelListDescription(data)).toEqual(data);
    });

    it("fails closed on a wrong shape", () => {
        expect(parseModelListDescription(null)).toEqual({ models: [] });
        expect(parseModelListDescription("models")).toEqual({ models: [] });
        expect(parseModelListDescription([])).toEqual({ models: [] });
        expect(parseModelListDescription({})).toEqual({ models: [] });
        expect(parseModelListDescription({ models: "article" })).toEqual({ models: [] });
    });

    it("leaves out a model that does not parse", () => {
        const data = {
            models: [
                { modelId: "article", name: "Article" },
                { modelId: "", name: "Empty" },
                { modelId: 1, name: "Number" },
                { modelId: "noName" },
                "product",
                null
            ]
        };

        expect(parseModelListDescription(data)).toEqual({
            models: [{ modelId: "article", name: "Article" }]
        });
    });

    it("copies only the known keys", () => {
        const data = { models: [{ modelId: "article", name: "Article", extra: true }] };

        expect(parseModelListDescription(data)).toEqual({
            models: [{ modelId: "article", name: "Article" }]
        });
    });
});
