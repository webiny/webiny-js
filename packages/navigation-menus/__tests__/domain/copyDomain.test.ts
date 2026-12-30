import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuTreeHash } from "~/api/domain/MenuTreeHash.js";
import { NodeTextHash } from "~/api/domain/NodeTextHash.js";
import { TranslationFlags } from "~/api/domain/TranslationFlags.js";
import { CopyPublish } from "~/api/domain/CopyPublish.js";
import { MenuNodeId } from "~/shared/MenuNodeId.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { RevisionTreeSearch } from "~/api/domain/RevisionTreeSearch.js";
import { MenuWatchIds } from "~/api/domain/MenuWatchIds.js";
import { SyncErrorMessage } from "~/api/domain/SyncErrorMessage.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";
import { NODE_ID_PATTERN } from "~/api/domain/constants.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";

const node = (
    id: string,
    children: NavigationMenuNode[] = [],
    extra: Partial<NavigationMenuNode> = {}
): NavigationMenuNode => ({
    id,
    type: "external",
    title: id,
    data: {},
    extensions: {},
    children,
    ...extra
});

const menu = (systemStamp: string | null): NavigationMenu => ({
    id: "m#1",
    menuId: "m",
    version: 1,
    status: "draft",
    locked: false,
    title: "m",
    tree: [],
    settings: {},
    systemStamp,
    savedOn: "",
    createdOn: "",
    savedBy: { id: "i", displayName: null, type: "admin" },
    createdBy: { id: "i", displayName: null, type: "admin" }
});

const state = (patch: Partial<NavigationMenuSyncState> = {}): NavigationMenuSyncState => ({
    menuId: "m",
    systemWrites: {},
    ...patch
});

describe("copy domain helpers", () => {
    it("MenuTreeHash ignores key order", () => {
        const a = [{ ...node("a"), data: { x: 1, y: 2 } }];
        const b = [{ ...node("a"), data: { y: 2, x: 1 } }];
        expect(MenuTreeHash.from(a).toString()).toBe(MenuTreeHash.from(b).toString());
        expect(MenuTreeHash.from(a).toString()).toMatch(/^[0-9a-f]{32}$/);
        expect(MenuTreeHash.from([node("b")]).toString()).not.toBe(MenuTreeHash.from(a).toString());
    });

    it("NodeTextHash reacts to title and translatable fields only", () => {
        const base = node("a", [], { extensions: { t: "x", o: "1" } });
        const h = NodeTextHash.from(base, ["t"]).toString();
        expect(NodeTextHash.from({ ...base, title: "other" }, ["t"]).toString()).not.toBe(h);
        expect(
            NodeTextHash.from({ ...base, extensions: { t: "x", o: "2" } }, ["t"]).toString()
        ).toBe(h);
        expect(
            NodeTextHash.from({ ...base, extensions: { t: "y", o: "1" } }, ["t"]).toString()
        ).not.toBe(h);
    });

    it("TranslationFlags.count skips tombstones and their subtrees", () => {
        const tree = [
            node("a", [node("a1", [], { missingTranslation: true })], { needsTranslation: true }),
            node("t", [node("t1", [], { needsTranslation: true })], { excludedFromSync: true })
        ];
        expect(TranslationFlags.count(tree)).toEqual({
            nodes: 2,
            translated: 0,
            needsTranslation: 1,
            missingTranslation: 1
        });
    });

    it("TranslationFlags.count counts a node with both flags once as not translated", () => {
        const tree = [
            node("a", [node("a1"), node("a2")], {
                needsTranslation: true,
                missingTranslation: true
            })
        ];
        expect(TranslationFlags.count(tree)).toEqual({
            nodes: 3,
            translated: 2,
            needsTranslation: 1,
            missingTranslation: 1
        });
    });

    it("CopyPublish.isPending", () => {
        expect(CopyPublish.isPending(menu("s1"), null, state({ pendingStamp: "s1" }))).toBe(true);
        expect(CopyPublish.isPending(menu("s1"), menu("s0"), state({ nextStamp: "s1" }))).toBe(
            true
        );
        expect(CopyPublish.isPending(menu("s1"), menu("s1"), state({ pendingStamp: "s1" }))).toBe(
            false
        );
        expect(CopyPublish.isPending(menu("s1"), null, null)).toBe(false);
        expect(CopyPublish.isPending(menu(null), null, state())).toBe(false);
    });

    it("CopyPublish.isPublishingMode", () => {
        expect(CopyPublish.isPublishingMode("publish")).toBe(true);
        expect(CopyPublish.isPublishingMode("publishWhenTranslated")).toBe(true);
        expect(CopyPublish.isPublishingMode("draft")).toBe(false);
        expect(CopyPublish.isPublishingMode("manual")).toBe(false);
        expect(CopyPublish.isPublishingMode(undefined)).toBe(false);
    });

    it("MenuNodeId.generate matches the pattern", () => {
        const id = MenuNodeId.generate();
        expect(id).toMatch(/^[0-9a-f]{32}$/);
        expect(NODE_ID_PATTERN.test(id)).toBe(true);
        expect(MenuNodeId.generate()).not.toBe(id);
    });

    it("MenuTree.toSourceTree drops tombstones and strips sync fields", () => {
        const tree = [
            node("a", [node("a1", [], { sourceNodeId: "x", movedBySync: true })], {
                sourceNodeId: "s",
                sourceTextHash: "h",
                sourceTitleBefore: "b",
                needsTranslation: true,
                missingTranslation: true,
                changedBySync: true
            }),
            node("t", [node("t1")], { excludedFromSync: true })
        ];
        expect(MenuTree.toSourceTree(tree)).toEqual([node("a", [node("a1")])]);
    });

    it("RevisionTreeSearch.byHashes returns the newest revision's source tree", () => {
        // The hash ignores target titles, so both revisions have the same one.
        const treeWith = (targetTitle: string) => [
            node("a", [], { targetTitle }),
            node("t", [], { excludedFromSync: true })
        ];
        const revisions = [
            { ...menu(null), id: "m#2", version: 2, tree: treeWith("New") },
            { ...menu(null), id: "m#1", version: 1, tree: treeWith("Old") }
        ];
        const hash = MenuTreeHash.from([node("a")]).toString();

        const found = RevisionTreeSearch.byHashes(revisions, [hash, "unknown"]);

        expect([...found]).toEqual([[hash, [node("a", [], { targetTitle: "New" })]]]);
    });

    it("MenuWatchIds.collect skips tombstones", () => {
        const watching = {
            watchIds: (item: NavigationMenuNode) => [`w:${item.id}`]
        } as unknown as NavigationNodeType.Interface;
        const tree = [
            node("a", [node("a1")]),
            node("t", [], { excludedFromSync: true, sourceNodeId: "t" })
        ];
        expect(MenuWatchIds.collect(tree, () => watching)).toEqual(["w:a", "w:a1"]);
    });

    it("SyncErrorMessage.describe names the first five issues and counts the rest", () => {
        const issues: NavigationMenuValidationIssue[] = Array.from({ length: 8 }, (_, index) => ({
            path: `nodes.n${index}`,
            nodeId: `n${index}`,
            code: "invalid",
            message: "Invalid."
        }));
        expect(SyncErrorMessage.describe(new NavigationMenuValidationError(issues))).toBe(
            "Node n0: invalid; Node n1: invalid; Node n2: invalid; Node n3: invalid; " +
                "Node n4: invalid (+3 more)"
        );
        expect(
            SyncErrorMessage.describe(new NavigationMenuValidationError(issues.slice(0, 5)))
        ).toBe(
            "Node n0: invalid; Node n1: invalid; Node n2: invalid; Node n3: invalid; " +
                "Node n4: invalid"
        );
    });
});
