import { describe, expect, it } from "vitest";
import {
    generateNodeId,
    MAX_LIST_NODES,
    MAX_NODE_DEPTH,
    MAX_TOTAL_NODES,
    NODE_ID_PATTERN
} from "./menuTree.js";

describe("menuTree", () => {
    it("generates 32 lowercase hex characters matching the node id pattern", () => {
        const id = generateNodeId();
        expect(id).toMatch(/^[0-9a-f]{32}$/);
        expect(id).toMatch(NODE_ID_PATTERN);
    });

    it("generates distinct ids", () => {
        const ids = new Set<string>();
        for (let i = 0; i < 1000; i++) {
            ids.add(generateNodeId());
        }
        expect(ids.size).toBe(1000);
    });

    it("exposes the tree limits", () => {
        expect(MAX_NODE_DEPTH).toBe(10);
        expect(MAX_LIST_NODES).toBe(20);
        expect(MAX_TOTAL_NODES).toBe(2000);
    });
});
