import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { MenuNodeId } from "./MenuNodeId.js";
import { NODE_ID_PATTERN } from "./menuTree.js";

describe("MenuNodeId", () => {
    it("generates 32 lowercase hex characters matching the node id pattern", () => {
        const id = MenuNodeId.generate();
        expect(id).toMatch(/^[0-9a-f]{32}$/);
        expect(id).toMatch(NODE_ID_PATTERN);
    });

    it("generates distinct ids", () => {
        const ids = new Set<string>();
        for (let i = 0; i < 1000; i++) {
            ids.add(MenuNodeId.generate());
        }
        expect(ids.size).toBe(1000);
    });
});
