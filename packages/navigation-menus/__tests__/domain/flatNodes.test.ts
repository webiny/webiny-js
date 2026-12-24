import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { StoredNavigationMenuNode } from "~/api/domain/StoredNavigationMenu.js";

const node = (id: string, children: NavigationMenuNode[] = []): NavigationMenuNode => ({
    id,
    type: "external",
    data: {},
    extensions: {},
    children
});

const stored = (id: string, parentId: string | null): StoredNavigationMenuNode => ({
    id,
    type: "external",
    data: {},
    extensions: {},
    parentId
});

const menu = (nodes: StoredNavigationMenuNode[]): StoredNavigationMenu => ({
    id: "main#0001",
    menuId: "main",
    version: 1,
    status: "draft",
    locked: false,
    title: "Main",
    nodes,
    settings: {},
    systemStamp: null,
    savedOn: "2026-12-01T00:00:00.000Z",
    createdOn: "2026-12-01T00:00:00.000Z",
    savedBy: { id: "admin", displayName: null, type: "admin" },
    createdBy: { id: "admin", displayName: null, type: "admin" }
});

describe("FlatNodes", () => {
    it("flattens a tree depth first and builds it back", () => {
        const tree = [node("a", [node("b", [node("c")]), node("d")]), node("e")];

        const nodes = FlatNodes.flatten(tree);

        expect(nodes.map(item => [item.id, item.parentId])).toEqual([
            ["a", null],
            ["b", "a"],
            ["c", "b"],
            ["d", "a"],
            ["e", null]
        ]);
        expect(nodes.every(item => !("children" in item))).toBe(true);
        expect(FlatNodes.toTree(nodes)).toEqual(tree);
    });

    it.each([
        { broken: "an unknown parent", nodes: [stored("a", "gone")] },
        { broken: "a circular parent", nodes: [stored("a", "b"), stored("b", "a")] },
        { broken: "a duplicate id", nodes: [stored("a", null), stored("a", null)] }
    ])("fails to read a stored menu with $broken", ({ nodes }) => {
        const result = StoredMenuReader.toMenu(menu(nodes));

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("NavigationMenus/Menu/PersistenceError");
    });
});
