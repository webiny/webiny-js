import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { MAX_LIST_NODES } from "./menuTree.js";
import { MAX_NODE_DEPTH } from "./menuTree.js";
import { MAX_TOTAL_NODES } from "./menuTree.js";

describe("menuTree", () => {
    it("exposes the tree limits", () => {
        expect(MAX_NODE_DEPTH).toBe(10);
        expect(MAX_LIST_NODES).toBe(20);
        expect(MAX_TOTAL_NODES).toBe(2000);
    });
});
