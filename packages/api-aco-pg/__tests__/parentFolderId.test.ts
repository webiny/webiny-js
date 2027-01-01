import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ParentFolderId } from "~/domain/ParentFolderId.js";

describe("ParentFolderId", () => {
    it("takes the root folder for none", () => {
        const parents = ["root", "", null, undefined, "a"].map(ParentFolderId.parse);
        expect(parents.map(parent => parent?.value)).toEqual([
            undefined,
            undefined,
            undefined,
            undefined,
            "a"
        ]);
    });
});
