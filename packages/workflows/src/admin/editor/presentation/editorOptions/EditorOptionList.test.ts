// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EditorOptionList } from "./EditorOptionList.js";
import { Result } from "@webiny/feature/admin";

describe("optionLists (R284)", () => {
    it("creates an empty list in a state", () => {
        expect(EditorOptionList.create("loading")).toEqual({ status: "loading", items: [] });
        expect(EditorOptionList.create("ready")).toEqual({ status: "ready", items: [] });
    });

    it("turns a fulfilled lookup into a ready list, also an empty one", () => {
        expect(EditorOptionList.fromResult(Result.ok(["a", "b"]))).toEqual({
            status: "ready",
            items: ["a", "b"]
        });
        expect(EditorOptionList.fromResult(Result.ok<string[]>([]))).toEqual({
            status: "ready",
            items: []
        });
    });

    it("turns a rejected lookup into a failed list with no items", () => {
        expect(
            EditorOptionList.fromResult<string>(Result.fail(new DomainError({ message: "down" })))
        ).toEqual({
            status: "failed",
            items: []
        });
    });
});
