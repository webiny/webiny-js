import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { INavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { menuTreeHash } from "~/api/domain/menuTreeHash.js";
import { nodeTextHash } from "~/api/domain/nodeTextHash.js";
import { countTranslationFlags } from "~/api/domain/translationFlags.js";
import { isPublishPending } from "~/api/domain/isPublishPending.js";
import { isPublishingMode } from "~/api/domain/isPublishingMode.js";
import { generateNodeId } from "~/api/domain/generateNodeId.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { collectWatchIds } from "~/api/domain/watchIds.js";
import { syncErrorMessage } from "~/api/domain/syncErrorMessage.js";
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
    systemWatchIds: [],
    systemWrites: {},
    ...patch
});

describe("copy domain helpers", () => {
    it("menuTreeHash ignores key order", () => {
        const a = [{ ...node("a"), data: { x: 1, y: 2 } }];
        const b = [{ ...node("a"), data: { y: 2, x: 1 } }];
        expect(menuTreeHash(a)).toBe(menuTreeHash(b));
        expect(menuTreeHash(a)).toMatch(/^[0-9a-f]{32}$/);
        expect(menuTreeHash([node("b")])).not.toBe(menuTreeHash(a));
    });

    it("nodeTextHash reacts to title and translatable fields only", () => {
        const base = node("a", [], { extensions: { t: "x", o: "1" } });
        const h = nodeTextHash(base, ["t"]);
        expect(nodeTextHash({ ...base, title: "other" }, ["t"])).not.toBe(h);
        expect(nodeTextHash({ ...base, extensions: { t: "x", o: "2" } }, ["t"])).toBe(h);
        expect(nodeTextHash({ ...base, extensions: { t: "y", o: "1" } }, ["t"])).not.toBe(h);
    });

    it("countTranslationFlags skips tombstones and their subtrees", () => {
        const tree = [
            node("a", [node("a1", [], { missingTranslation: true })], { needsTranslation: true }),
            node("t", [node("t1", [], { needsTranslation: true })], { excludedFromSync: true })
        ];
        expect(countTranslationFlags(tree)).toEqual({
            nodes: 2,
            translated: 0,
            needsTranslation: 1,
            missingTranslation: 1
        });
    });

    it("countTranslationFlags counts a node with both flags once as not translated", () => {
        const tree = [
            node("a", [node("a1"), node("a2")], {
                needsTranslation: true,
                missingTranslation: true
            })
        ];
        expect(countTranslationFlags(tree)).toEqual({
            nodes: 3,
            translated: 2,
            needsTranslation: 1,
            missingTranslation: 1
        });
    });

    it("isPublishPending", () => {
        expect(isPublishPending(menu("s1"), null, state({ pendingStamp: "s1" }))).toBe(true);
        expect(isPublishPending(menu("s1"), menu("s0"), state({ nextStamp: "s1" }))).toBe(true);
        expect(isPublishPending(menu("s1"), menu("s1"), state({ pendingStamp: "s1" }))).toBe(false);
        expect(isPublishPending(menu("s1"), null, null)).toBe(false);
        expect(isPublishPending(menu(null), null, state())).toBe(false);
    });

    it("isPublishingMode", () => {
        expect(isPublishingMode("publish")).toBe(true);
        expect(isPublishingMode("publishWhenTranslated")).toBe(true);
        expect(isPublishingMode("draft")).toBe(false);
        expect(isPublishingMode("manual")).toBe(false);
        expect(isPublishingMode(undefined)).toBe(false);
    });

    it("generateNodeId matches the pattern", () => {
        const id = generateNodeId();
        expect(id).toMatch(/^[0-9a-f]{32}$/);
        expect(NODE_ID_PATTERN.test(id)).toBe(true);
        expect(generateNodeId()).not.toBe(id);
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

    it("collectWatchIds skips tombstones", () => {
        const watching = {
            watchIds: (item: NavigationMenuNode) => [`w:${item.id}`]
        } as unknown as INavigationNodeType;
        const tree = [
            node("a", [node("a1")]),
            node("t", [], { excludedFromSync: true, sourceNodeId: "t" })
        ];
        expect(collectWatchIds(tree, () => watching)).toEqual(["w:a", "w:a1"]);
    });

    it("syncErrorMessage names the first five issues and counts the rest", () => {
        const issues: NavigationMenuValidationIssue[] = Array.from({ length: 8 }, (_, index) => ({
            path: `nodes.n${index}`,
            nodeId: `n${index}`,
            code: "invalid",
            message: "Invalid."
        }));
        expect(syncErrorMessage(new NavigationMenuValidationError(issues))).toBe(
            "Node n0: invalid; Node n1: invalid; Node n2: invalid; Node n3: invalid; " +
                "Node n4: invalid (+3 more)"
        );
        expect(syncErrorMessage(new NavigationMenuValidationError(issues.slice(0, 5)))).toBe(
            "Node n0: invalid; Node n1: invalid; Node n2: invalid; Node n3: invalid; " +
                "Node n4: invalid"
        );
    });
});
