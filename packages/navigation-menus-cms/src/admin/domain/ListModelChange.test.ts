import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ListModelChange } from "./ListModelChange.js";

const STORED = {
    modelId: "article",
    where: { title_contains: "a" },
    sort: ["title_ASC"],
    limit: 10
};

describe("ListModelChange", () => {
    it("writes the new model with the default sort and no where, keeping the rest", () => {
        const next = ListModelChange.from(STORED, "product").next();

        expect(next).toStrictEqual({
            modelId: "product",
            sort: ["firstPublishedOn_DESC"],
            limit: 10
        });
        expect(STORED.where).toStrictEqual({ title_contains: "a" });
    });

    it("picks a first model on data without one", () => {
        const data = { sort: ["firstPublishedOn_DESC"], limit: 10 };

        const next = ListModelChange.from(data, "article").next();

        expect(next).toStrictEqual({
            modelId: "article",
            sort: ["firstPublishedOn_DESC"],
            limit: 10
        });
    });

    it("returns the same data for the same model", () => {
        const next = ListModelChange.from(STORED, "article").next();

        expect(next).toBe(STORED);
    });
});
