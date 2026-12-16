import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ModelListDescription } from "./ModelListDescription.js";

describe("ModelListDescription", () => {
    it("reads the listed models", () => {
        const data = {
            models: [
                { modelId: "article", name: "Article" },
                { modelId: "product", name: "Product" }
            ]
        };

        expect(ModelListDescription.parse(data)).toEqual(data);
    });

    it("fails closed on a wrong shape", () => {
        expect(ModelListDescription.parse(null)).toEqual({ models: [] });
        expect(ModelListDescription.parse("models")).toEqual({ models: [] });
        expect(ModelListDescription.parse([])).toEqual({ models: [] });
        expect(ModelListDescription.parse({})).toEqual({ models: [] });
        expect(ModelListDescription.parse({ models: "article" })).toEqual({ models: [] });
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

        expect(ModelListDescription.parse(data)).toEqual({
            models: [{ modelId: "article", name: "Article" }]
        });
    });

    it("copies only the known keys", () => {
        const data = { models: [{ modelId: "article", name: "Article", extra: true }] };

        expect(ModelListDescription.parse(data)).toEqual({
            models: [{ modelId: "article", name: "Article" }]
        });
    });
});
