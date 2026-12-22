import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { CopyTombstones } from "./CopyTombstones.js";

const node = (id: string, title: string, extra: Partial<EditorNode> = {}): EditorNode => ({
    id,
    type: "link",
    title,
    data: {},
    extensions: {},
    children: [],
    ...extra
});

const tombstones = (): CopyTombstones =>
    CopyTombstones.from(
        [node("t1", "Old"), node("t2", "", { restorePending: true })],
        item => item.title || `Type ${item.type}`
    );

describe("CopyTombstones", () => {
    it("lists the titles, with the type label for an empty title, and the restore pending flag", () => {
        expect(tombstones().toVms()).toEqual([
            { id: "t1", title: "Old", titleInherited: false, restorePending: false },
            { id: "t2", title: "Type link", titleInherited: true, restorePending: true }
        ]);
    });

    it("words a restore of one node with its title", () => {
        expect(tombstones().restoredText(["t1"])).toBe("Old is restored with the next sync.");
        expect(tombstones().restoredText(["zz"])).toBe("The node is restored with the next sync.");
    });

    it("words a restore of several nodes with the count", () => {
        expect(tombstones().restoredText(["t1", "t2"])).toBe(
            "2 nodes are restored with the next sync."
        );
    });
});
