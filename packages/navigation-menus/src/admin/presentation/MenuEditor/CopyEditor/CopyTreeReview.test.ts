import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import { CopyTreeReview } from "./CopyTreeReview.js";
import type { CopyTreeReviewInput } from "./CopyTreeReview.js";

const node = (id: string, extra: Partial<EditorNode> = {}): EditorNode => ({
    id,
    type: "link",
    title: id,
    data: {},
    extensions: {},
    children: [],
    ...extra
});

const kinds: NodeKindResolver = {
    isKnown: type => type !== "mystery",
    expands: () => false
};

// Seven nodes in two levels, depth-first n1 to n7.
const small = (): EditorNode[] => [
    node("n1", { needsTranslation: true }),
    node("n2", { missingTranslation: true, children: [node("n3", { movedBySync: true })] }),
    node("n4", { changedBySync: true }),
    node("n5"),
    node("n6"),
    node("n7")
];

const issueMap: Record<string, MenuNodeIssue[]> = {
    n5: [{ code: "urlNotBuilt" }],
    n6: [{ code: "generatedUrlNotBuilt", count: 3 }]
};

const input = (
    tree: EditorNode[],
    extra: Partial<CopyTreeReviewInput> = {}
): CopyTreeReviewInput => ({
    tree,
    kinds,
    issuesOf: id => issueMap[id] ?? [],
    validationIds: new Set(),
    scope: "copy",
    ...extra
});

describe("CopyTreeReview", () => {
    it("counts progress by the API rule", () => {
        const review = CopyTreeReview.from(input(small()));

        expect(review.progress()).toEqual({ nodes: 7, translated: 5, percent: 71 });
    });

    it("counts flags in order, once per node and kind", () => {
        const review = CopyTreeReview.from(input(small()));

        expect(review.flagCounts()).toEqual([
            { text: "Needs translation", variant: "warning-light", count: 1 },
            { text: "Missing translation", variant: "accent-light", count: 1 },
            { text: "URL not built", variant: "destructive-light", count: 2 },
            { text: "Moved by sync", variant: "neutral-light", count: 1 },
            { text: "Changed by sync", variant: "neutral-muted", count: 1 }
        ]);
    });

    it("counts a node moved and changed by sync only as moved", () => {
        const tree = [node("a", { movedBySync: true, changedBySync: true })];

        const review = CopyTreeReview.from(input(tree));

        expect(review.flagCounts()).toEqual([
            { text: "Moved by sync", variant: "neutral-light", count: 1 }
        ]);
    });

    it("counts broken, query invalid, unknown type and validation flags", () => {
        const tree = [node("a"), node("b", { type: "mystery" }), node("c")];
        const issues: Record<string, MenuNodeIssue[]> = {
            a: [{ code: "notLive" }, { code: "queryInvalid", reason: "fieldRemoved" }]
        };

        const review = CopyTreeReview.from(
            input(tree, { issuesOf: id => issues[id] ?? [], validationIds: new Set(["c"]) })
        );

        expect(review.flagCounts().map(flag => flag.text)).toEqual([
            "Broken",
            "Rule invalid",
            "Unknown type",
            "Fix errors"
        ]);
        expect(review.flaggedIds()).toEqual(["a", "b", "c"]);
    });

    it("counts only the kinds an original shares with a copy", () => {
        const tree = [...small(), node("m", { type: "mystery" })];
        const issues: Record<string, MenuNodeIssue[]> = {
            n1: [{ code: "notLive" }],
            n5: [{ code: "urlNotBuilt" }],
            n6: [{ code: "queryInvalid", reason: "fieldRemoved" }]
        };

        const review = CopyTreeReview.from(
            input(tree, {
                issuesOf: id => issues[id] ?? [],
                validationIds: new Set(["n7"]),
                scope: "original"
            })
        );

        // n2 (missing translation), n3 (moved) and n4 (changed) carry copy flags only.
        expect(review.flaggedIds()).toEqual(["n1", "n5", "n6", "n7", "m"]);
        expect(review.filter("flagged")?.matchIds).toEqual(["n1", "n5", "n6", "n7", "m"]);
        expect(review.flagCounts()).toEqual([
            { text: "Broken", variant: "destructive-light", count: 1 },
            { text: "URL not built", variant: "destructive-light", count: 1 },
            { text: "Rule invalid", variant: "destructive-light", count: 1 },
            { text: "Unknown type", variant: "destructive-light", count: 1 },
            { text: "Fix errors", variant: "destructive-light", count: 1 }
        ]);
    });

    it("lists flagged ids depth-first without a changed-only node", () => {
        const review = CopyTreeReview.from(input(small()));

        expect(review.flaggedIds()).toEqual(["n1", "n2", "n3", "n5", "n6"]);
    });

    it("knows the filter modes", () => {
        expect(CopyTreeReview.isFilter("all")).toBe(true);
        expect(CopyTreeReview.isFilter("flagged")).toBe(true);
        expect(CopyTreeReview.isFilter("syncChanged")).toBe(true);
        expect(CopyTreeReview.isFilter("other")).toBe(false);
    });

    it("does not flag an issue code it does not know", () => {
        const tree = [node("a")];

        const review = CopyTreeReview.from(input(tree, { issuesOf: () => [{ code: "other" }] }));

        expect(review.flaggedIds()).toEqual([]);
        expect(review.flagCounts()).toEqual([]);
    });

    it("lists sync-changed ids", () => {
        const review = CopyTreeReview.from(input(small()));

        expect(review.syncChangedIds()).toEqual(["n3", "n4"]);
    });

    it("lists every node depth-first", () => {
        const review = CopyTreeReview.from(input(small()));

        expect(review.orderedIds()).toEqual(["n1", "n2", "n3", "n4", "n5", "n6", "n7"]);
    });

    it("answers null for the all filter", () => {
        const review = CopyTreeReview.from(input(small()));

        expect(review.filter("all")).toBeNull();
    });

    it("matches the flagged ids and keeps a clean parent of a flagged child, muted", () => {
        const tree = [node("p", { children: [node("c", { needsTranslation: true })] }), node("x")];

        const review = CopyTreeReview.from(input(tree));
        const result = review.filter("flagged");

        expect(result).toEqual({
            ids: ["p", "c"],
            matchIds: ["c"],
            mutedIds: ["p"],
            ancestorIds: ["p"]
        });
        expect(result?.matchIds).toEqual(review.flaggedIds());
    });

    it("keeps a flagged parent of a flagged child as an ancestor, not muted", () => {
        const tree = [
            node("p", {
                needsTranslation: true,
                children: [node("c", { missingTranslation: true })]
            })
        ];

        const result = CopyTreeReview.from(input(tree)).filter("flagged");

        expect(result).toEqual({
            ids: ["p", "c"],
            matchIds: ["p", "c"],
            mutedIds: [],
            ancestorIds: ["p"]
        });
    });

    it("filters by sync changes, with ancestors through several levels", () => {
        const tree = [
            node("a", {
                children: [node("b", { children: [node("c", { changedBySync: true })] })]
            }),
            node("d")
        ];

        const result = CopyTreeReview.from(input(tree)).filter("syncChanged");

        expect(result).toEqual({
            ids: ["a", "b", "c"],
            matchIds: ["c"],
            mutedIds: ["a", "b"],
            ancestorIds: ["a", "b"]
        });
    });

    it("makes only the nodes a bulk action changes checkable", () => {
        const review = CopyTreeReview.from(input(small()));

        expect(review.isCheckable("n1")).toBe(true);
        expect(review.isCheckable("n3")).toBe(true);
        expect(review.isCheckable("n4")).toBe(true);
        expect(review.isCheckable("n2")).toBe(false);
        expect(review.isCheckable("n5")).toBe(false);
        expect(review.isCheckable("missing")).toBe(false);
    });
});
