import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createOptionList } from "./optionLists.js";
import { GatewayError } from "@webiny/app/errors/index.js";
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
        expect(toOptionList<string>(Result.fail(new GatewayError({ message: "down" })))).toEqual({
            status: "failed",
            items: []
        });
    });
});
