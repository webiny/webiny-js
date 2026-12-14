// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createOptionList } from "./optionLists.js";
import { Result } from "@webiny/feature/admin";
import { toOptionList } from "./optionLists.js";

describe("optionLists (R284)", () => {
    it("creates an empty list in a state", () => {
        expect(createOptionList("loading")).toEqual({ status: "loading", items: [] });
        expect(createOptionList("ready")).toEqual({ status: "ready", items: [] });
    });

    it("turns a fulfilled lookup into a ready list, also an empty one", () => {
        expect(toOptionList(Result.ok(["a", "b"]))).toEqual({
            status: "ready",
            items: ["a", "b"]
        });
        expect(toOptionList(Result.ok<string[]>([]))).toEqual({
            status: "ready",
            items: []
        });
    });

    it("turns a rejected lookup into a failed list with no items", () => {
        expect(toOptionList<string>(Result.fail(new DomainError({ message: "down" })))).toEqual({
            status: "failed",
            items: []
        });
    });
});
