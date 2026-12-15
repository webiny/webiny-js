import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { TagProps } from "@webiny/admin-ui";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { RowFlagsInput } from "./RowFlags.js";
import type { RowTag } from "./RowFlags.js";
import { PREVIEW_TAG } from "./RowFlags.js";
import { RowFlags } from "./RowFlags.js";

type TagVariant = NonNullable<TagProps["variant"]>;

/** The variants of admin-ui `Tag` (`admin-ui/src/Tag/Tag.tsx`). */
const TAG_VARIANTS: TagVariant[] = [
    "neutral-base",
    "neutral-base-outline",
    "neutral-light",
    "neutral-muted",
    "neutral-strong",
    "neutral-xstrong",
    "neutral-dark",
    "accent-light",
    "success-light",
    "warning-light",
    "destructive-light"
];

const node = (extra: Partial<EditorNode> = {}): EditorNode => ({
    id: "a",
    type: "group",
    title: "A",
    data: {},
    extensions: {},
    children: [],
    ...extra
});

const input = (overrides: Partial<RowFlagsInput> = {}): RowFlagsInput => ({
    node: node(),
    known: true,
    expands: false,
    issues: [],
    queryError: null,
    hasValidationIssues: false,
    incomplete: false,
    collapsedDescendants: null,
    collapsedGenerated: null,
    previewLoaded: false,
    isCopy: false,
    dismissible: false,
    ...overrides
});

const texts = (tags: RowTag[]): string[] => tags.map(tag => tag.text);

describe("RowFlags", () => {
    it("tags a copy node without a source as added in this copy, after the translation tags", () => {
        const tags = RowFlags.of(
            input({
                isCopy: true,
                node: node({ needsTranslation: true, missingTranslation: true })
            })
        );

        expect(tags).toEqual([
            { text: "Needs translation", variant: "warning-light", dismiss: null },
            { text: "Missing translation", variant: "accent-light", dismiss: null },
            { text: "Added in this copy", variant: "success-light", dismiss: null }
        ]);
    });

    it("never tags a node with a source, or a node outside a copy, as added", () => {
        expect(RowFlags.of(input({ isCopy: true, node: node({ sourceNodeId: "s" }) }))).toEqual([]);
        expect(RowFlags.of(input({ isCopy: false }))).toEqual([]);
    });

    it("tags changedBySync without movedBySync as changed by sync", () => {
        expect(
            RowFlags.of(
                input({ isCopy: true, node: node({ sourceNodeId: "s", changedBySync: true }) })
            )
        ).toEqual([{ text: "Changed by sync", variant: "neutral-muted", dismiss: null }]);
    });

    it("tags both flags only as moved by sync", () => {
        expect(
            RowFlags.of(
                input({
                    isCopy: true,
                    node: node({ sourceNodeId: "s", changedBySync: true, movedBySync: true })
                })
            )
        ).toEqual([{ text: "Moved by sync", variant: "neutral-light", dismiss: null }]);
    });

    it("dismisses the sync tags only when dismissible", () => {
        const moved = node({ sourceNodeId: "s", movedBySync: true });
        const changed = node({ sourceNodeId: "s", changedBySync: true });

        expect(
            RowFlags.of(input({ isCopy: true, node: moved, dismissible: true }))[0].dismiss
        ).toBe("reviewed");
        expect(
            RowFlags.of(input({ isCopy: true, node: changed, dismissible: true }))[0].dismiss
        ).toBe("reviewed");
        expect(RowFlags.of(input({ isCopy: true, node: moved }))[0].dismiss).toBeNull();
    });

    it("gives every other tag dismiss null even when dismissible", () => {
        const tags = RowFlags.of(
            input({
                dismissible: true,
                isCopy: true,
                hasValidationIssues: true,
                node: node({ needsTranslation: true, hidden: true })
            })
        );

        expect(tags.length).toBeGreaterThan(3);
        expect(tags.every(tag => tag.dismiss === null)).toBe(true);
    });

    it("has no tags for a plain node", () => {
        expect(RowFlags.of(input())).toEqual([]);
    });

    it("tags a node with a condition without a value as incomplete", () => {
        expect(RowFlags.of(input({ incomplete: true }))).toEqual([
            { text: "Incomplete", variant: "warning-light", dismiss: null }
        ]);
    });

    it("shows fix errors instead of incomplete on a node with validation issues", () => {
        expect(texts(RowFlags.of(input({ incomplete: true, hasValidationIssues: true })))).toEqual([
            "Fix errors"
        ]);
    });

    it("tags validation issues", () => {
        expect(RowFlags.of(input({ hasValidationIssues: true }))).toEqual([
            { text: "Fix errors", variant: "destructive-light", dismiss: null }
        ]);
    });

    it("tags an unknown type", () => {
        expect(RowFlags.of(input({ known: false }))).toEqual([
            { text: "Unknown type", variant: "destructive-light", dismiss: null }
        ]);
    });

    it("tags each build issue", () => {
        const tags = RowFlags.of(
            input({
                issues: [
                    { code: "notLive" },
                    { code: "urlNotBuilt" },
                    { code: "generatedUrlNotBuilt", count: 3 },
                    { code: "queryInvalid", reason: "fieldTypeChanged", field: "Date" }
                ]
            })
        );

        expect(tags).toEqual([
            { text: "Broken", variant: "destructive-light", dismiss: null },
            { text: "URL not built", variant: "destructive-light", dismiss: null },
            { text: "3 URLs not built", variant: "destructive-light", dismiss: null },
            {
                text: "Rule invalid: field Date changed type",
                variant: "destructive-light",
                dismiss: null
            }
        ]);
    });

    it("leaves the unknown type issue to the known flag", () => {
        expect(RowFlags.of(input({ issues: [{ code: "unknownType" }] }))).toEqual([]);
    });

    it("tags a query error with its reason", () => {
        expect(
            RowFlags.of(
                input({
                    expands: true,
                    previewLoaded: true,
                    queryError: { code: "fieldRemoved", field: "Region", message: "Removed." }
                })
            )
        ).toEqual([
            {
                text: "Rule invalid: field Region removed",
                variant: "destructive-light",
                dismiss: null
            }
        ]);
        expect(
            texts(
                RowFlags.of(
                    input({
                        expands: true,
                        previewLoaded: true,
                        queryError: {
                            code: "operatorNotAllowed",
                            field: "Tags",
                            message: "Not allowed."
                        }
                    })
                )
            )
        ).toEqual(["Rule invalid: operator not allowed on Tags"]);
    });

    it("leaves the field part out of a query reason without a field name", () => {
        const tags = RowFlags.of(
            input({
                issues: [
                    { code: "queryInvalid", reason: "fieldRemoved", field: "" },
                    { code: "queryInvalid", reason: "fieldTypeChanged" },
                    { code: "queryInvalid", reason: "operatorNotAllowed", field: "" }
                ]
            })
        );

        expect(texts(tags)).toEqual([
            "Rule invalid: field removed",
            "Rule invalid: field changed type",
            "Rule invalid: operator not allowed"
        ]);
    });

    it("shows the same query reason once when the build and the preview both report it", () => {
        const tags = RowFlags.of(
            input({
                expands: true,
                previewLoaded: true,
                issues: [{ code: "queryInvalid", reason: "fieldRemoved", field: "Region" }],
                queryError: { code: "fieldRemoved", field: "Region", message: "Removed." }
            })
        );

        expect(texts(tags)).toEqual(["Rule invalid: field Region removed"]);
    });

    it("names the area of a build issue", () => {
        const tags = RowFlags.of(
            input({
                issues: [
                    {
                        code: "queryInvalid",
                        reason: "fieldRemoved",
                        field: "Region",
                        area: "conditions"
                    }
                ]
            })
        );

        expect(texts(tags)).toEqual(["Rule invalid: conditions"]);
    });

    it("names the order and limit areas", () => {
        const order = RowFlags.of(
            input({
                issues: [{ code: "queryInvalid", reason: "operatorNotAllowed", area: "order" }]
            })
        );
        const limit = RowFlags.of(
            input({
                issues: [{ code: "queryInvalid", reason: "operatorNotAllowed", area: "limit" }]
            })
        );

        expect(texts(order)).toEqual(["Rule invalid: order"]);
        expect(texts(limit)).toEqual(["Rule invalid: limit"]);
    });

    it("shows one area tag when the build issue and the preview error name the same area", () => {
        const tags = RowFlags.of(
            input({
                expands: true,
                previewLoaded: true,
                issues: [
                    {
                        code: "queryInvalid",
                        reason: "fieldRemoved",
                        field: "Region",
                        area: "conditions"
                    }
                ],
                queryError: {
                    code: "fieldRemoved",
                    field: "Region",
                    area: "conditions",
                    message: "Removed."
                }
            })
        );

        expect(texts(tags)).toEqual(["Rule invalid: conditions"]);
    });

    it("shows one area tag when only the preview error names the area", () => {
        const tags = RowFlags.of(
            input({
                expands: true,
                previewLoaded: true,
                issues: [{ code: "queryInvalid", reason: "fieldRemoved", field: "Region" }],
                queryError: {
                    code: "fieldRemoved",
                    field: "Region",
                    area: "conditions",
                    message: "Removed."
                }
            })
        );

        expect(texts(tags)).toEqual(["Rule invalid: conditions"]);
    });

    it("tags the copy flags", () => {
        const tags = RowFlags.of(
            input({
                isCopy: true,
                node: node({
                    sourceNodeId: "s",
                    needsTranslation: true,
                    missingTranslation: true,
                    movedBySync: true
                })
            })
        );

        expect(tags).toEqual([
            { text: "Needs translation", variant: "warning-light", dismiss: null },
            { text: "Missing translation", variant: "accent-light", dismiss: null },
            { text: "Moved by sync", variant: "neutral-light", dismiss: null }
        ]);
    });

    it("tags an inline list node", () => {
        expect(
            RowFlags.of(
                input({
                    node: node({ type: "testList", expandPlacement: "inline" }),
                    expands: true
                })
            )
        ).toEqual([{ text: "List · in line", variant: "neutral-muted", dismiss: null }]);
        expect(
            RowFlags.of(input({ node: node({ type: "testList", expandPlacement: "children" }) }))
        ).toEqual([]);
    });

    it("tags a hidden node", () => {
        expect(RowFlags.of(input({ node: node({ hidden: true }) }))).toEqual([
            { text: "Hidden", variant: "neutral-muted", dismiss: null }
        ]);
    });

    it("tags a node with a URL override", () => {
        expect(
            RowFlags.of(input({ node: node({ overrides: { entryUrlTemplate: "/x" } }) }))
        ).toEqual([{ text: "URL override", variant: "neutral-muted", dismiss: null }]);
    });

    it("gives a node with an empty overrides map no URL override tag", () => {
        expect(RowFlags.of(input({ node: node({ overrides: {} }) }))).toEqual([]);
    });

    it("tags a collapsed group with its descendant count", () => {
        expect(RowFlags.of(input({ collapsedDescendants: 24 }))).toEqual([
            { text: "24", variant: "neutral-muted", dismiss: null }
        ]);
    });

    it("tags a collapsed list node with its last generated count, stronger", () => {
        expect(RowFlags.of(input({ expands: true, collapsedGenerated: 7 }))).toEqual([
            { text: "7 generated", variant: "neutral-muted", dismiss: null }
        ]);
    });

    it("gives a list node without a known generated count no count tag", () => {
        expect(RowFlags.of(input({ expands: true, collapsedGenerated: null }))).toEqual([]);
    });

    it("shows the preview query error only on an expanded list node with a loaded preview", () => {
        const queryError = { code: "fieldRemoved", field: "Region", message: "Removed." } as const;
        // Collapsed, or expanded while the read runs or after it failed.
        expect(RowFlags.of(input({ expands: true, queryError }))).toEqual([]);
    });

    it("ignores a stale preview query error on a node whose type no longer expands", () => {
        expect(
            RowFlags.of(
                input({
                    previewLoaded: true,
                    queryError: { code: "fieldRemoved", field: "Region", message: "Removed." }
                })
            )
        ).toEqual([]);
    });

    it("gives a collapsed list node no count tag and keeps its build issue tags", () => {
        expect(RowFlags.of(input({ expands: true }))).toEqual([]);
        expect(
            texts(
                RowFlags.of(
                    input({
                        expands: true,
                        issues: [
                            { code: "generatedUrlNotBuilt", count: 3 },
                            { code: "queryInvalid", reason: "fieldRemoved", field: "Region" }
                        ]
                    })
                )
            )
        ).toEqual(["3 URLs not built", "Rule invalid: field Region removed"]);
    });

    it("orders the tags", () => {
        const tags = RowFlags.of(
            input({
                isCopy: true,
                node: node({
                    type: "testList",
                    expandPlacement: "inline",
                    hidden: true,
                    movedBySync: true,
                    overrides: { entryUrlTemplate: "/x" }
                }),
                known: false,
                expands: true,
                issues: [{ code: "notLive" }],
                queryError: { code: "fieldRemoved", field: "Region", message: "Removed." },
                hasValidationIssues: true,
                previewLoaded: true
            })
        );

        expect(texts(tags)).toEqual([
            "Fix errors",
            "Unknown type",
            "Broken",
            "Rule invalid: field Region removed",
            "Added in this copy",
            "Moved by sync",
            "List · in line",
            "URL override",
            "Hidden"
        ]);
    });

    it("shows no copy-only tag for an original", () => {
        const tags = RowFlags.of(
            input({
                isCopy: false,
                dismissible: true,
                node: node({
                    needsTranslation: true,
                    missingTranslation: true,
                    movedBySync: true,
                    changedBySync: true
                })
            })
        );

        expect(tags).toEqual([]);
    });

    it("tags preview rows as preview", () => {
        expect(PREVIEW_TAG).toEqual({ text: "Preview", variant: "neutral-light", dismiss: null });
    });

    it("uses admin-ui Tag variants only", () => {
        const tags = RowFlags.of(
            input({
                isCopy: true,
                node: node({
                    expandPlacement: "inline",
                    hidden: true,
                    needsTranslation: true,
                    missingTranslation: true,
                    movedBySync: true,
                    overrides: { entryUrlTemplate: "/x" }
                }),
                known: false,
                expands: true,
                issues: [
                    { code: "notLive" },
                    { code: "urlNotBuilt" },
                    { code: "generatedUrlNotBuilt", count: 2 }
                ],
                queryError: { code: "fieldRemoved", field: "Region", message: "Removed." },
                hasValidationIssues: true,
                previewLoaded: true
            })
        );

        expect(tags.length).toBeGreaterThan(0);
        for (const tag of [...tags, PREVIEW_TAG]) {
            expect(TAG_VARIANTS).toContain(tag.variant);
        }
    });
});
