import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { EditorNode } from "./EditorNode.js";
import { describeUnsavedEdits } from "./describeUnsavedEdits.js";
import { unsavedEditsAsText } from "./describeUnsavedEdits.js";
import type { UnsavedEditsInput } from "./describeUnsavedEdits.js";

const make = (id: string, title: string, children: EditorNode[] = []): EditorNode => ({
    id,
    type: "page",
    title,
    data: {},
    extensions: {},
    children
});

const names = (...ids: string[]): EditorNode[] => ids.map(id => make(id, id));

const describeTrees = (
    loaded: EditorNode[],
    working: EditorNode[]
): ReturnType<typeof describeUnsavedEdits> => {
    const input: UnsavedEditsInput = {
        loaded,
        working,
        typeLabel: type => `Label ${type}`,
        fieldLabel: fieldId => `Field ${fieldId}`
    };
    return describeUnsavedEdits(input);
};

describe("describeUnsavedEdits", () => {
    const fiveSiblings = (): EditorNode[] => names("Start", "Blog", "Preise", "Docs", "Kontakt");

    it("describes marking a node as translated", () => {
        const loaded = [{ ...make("a", "A"), needsTranslation: true }];
        const working = [{ ...make("a", "A"), needsTranslation: false }];

        expect(describeTrees(loaded, working)).toEqual([
            { nodeId: "a", title: "A", description: "Marked as translated" }
        ]);
    });

    it("describes marking a node as reviewed for either sync flag", () => {
        const changed = [{ ...make("a", "A"), changedBySync: true }];
        const moved = [{ ...make("b", "B"), movedBySync: true }];

        expect(describeTrees(changed, [{ ...make("a", "A"), changedBySync: false }])).toEqual([
            { nodeId: "a", title: "A", description: "Marked as reviewed" }
        ]);
        expect(describeTrees(moved, [{ ...make("b", "B"), movedBySync: false }])).toEqual([
            { nodeId: "b", title: "B", description: "Marked as reviewed" }
        ]);
    });

    it("lists a false on a flag that was absent as nothing", () => {
        const working = [
            { ...make("a", "A"), needsTranslation: false, changedBySync: false, movedBySync: false }
        ];

        expect(describeTrees([make("a", "A")], working)).toEqual([]);
    });

    it("joins a mark with a title edit into one item", () => {
        const loaded = [{ ...make("a", "A"), needsTranslation: true }];
        const working = [{ ...make("a", "Neu"), needsTranslation: false }];

        expect(describeTrees(loaded, working)).toEqual([
            { nodeId: "a", title: "Neu", description: "Title: Neu; Marked as translated" }
        ]);
    });

    it("returns nothing for an unchanged tree", () => {
        expect(describeTrees(fiveSiblings(), fiveSiblings())).toEqual([]);
    });

    it("describes a renamed node", () => {
        const working = fiveSiblings();
        working[2] = make("Preise", "Partnerprogramm für Agenturen");
        const loaded = fiveSiblings();
        loaded[2] = make("Preise", "Partnerprogramm");
        expect(describeTrees(loaded, working)).toEqual([
            {
                nodeId: "Preise",
                title: "Partnerprogramm für Agenturen",
                description: "Title: Partnerprogramm für Agenturen"
            }
        ]);
    });

    it("describes a moved node and reports only that node", () => {
        const working = names("Start", "Preise", "Blog", "Docs", "Kontakt");
        expect(describeTrees(fiveSiblings(), working)).toEqual([
            { nodeId: "Blog", title: "Blog", description: "Moved after Preise" }
        ]);
    });

    it("describes a node moved to the top of the menu or of a parent", () => {
        const loaded = [make("A", "A", [make("B", "B")]), make("E", "E"), make("D", "D")];
        const working = [make("D", "D"), make("A", "A", [make("B", "B")]), make("E", "E")];
        expect(describeTrees(loaded, working)).toEqual([
            { nodeId: "D", title: "D", description: "Moved to the top of the menu" }
        ]);

        const toParentTop = [make("A", "A", [make("D", "D"), make("B", "B"), make("C", "C")])];
        expect(
            describeTrees(
                [make("A", "A", [make("B", "B"), make("C", "C")]), make("D", "D")],
                toParentTop
            )
        ).toEqual([{ nodeId: "D", title: "D", description: "Moved to the top of A" }]);
    });

    it("describes changed external data as the URL", () => {
        const loaded: EditorNode = {
            ...make("Docs", "Docs"),
            type: "external",
            data: { url: "https://webiny.com/docs" }
        };
        const working: EditorNode = { ...loaded, data: { url: "https://webiny.com/de/docs" } };
        expect(describeTrees([loaded], [working])).toEqual([
            { nodeId: "Docs", title: "Docs", description: "URL: https://webiny.com/de/docs" }
        ]);
    });

    it("describes changed data of other types with the type label", () => {
        const loaded = make("P", "P");
        const working: EditorNode = { ...loaded, data: { pageId: "1" } };
        expect(describeTrees([loaded], [working])[0].description).toBe("Label page changed");
    });

    it("reports a removed node without moves for its neighbours", () => {
        const working = names("Start", "Preise", "Docs", "Kontakt");
        expect(describeTrees(fiveSiblings(), working)).toEqual([
            { nodeId: "Blog", title: "Blog", description: "Removed" }
        ]);
    });

    it("reports an added node without moves for its neighbours", () => {
        const working = names("Start", "Blog", "New", "Preise", "Docs", "Kontakt");
        expect(describeTrees(fiveSiblings(), working)).toEqual([
            { nodeId: "New", title: "New", description: "Added" }
        ]);
    });

    it("gives one item for a removed subtree and the type label for an empty title", () => {
        const loaded = [make("A", "", [make("B", "B", [make("C", "C")])]), make("D", "D")];
        expect(describeTrees(loaded, [make("D", "D")])).toEqual([
            { nodeId: "A", title: "Label page", description: "Removed" }
        ]);
    });

    it("joins several changes with a semicolon in a fixed order", () => {
        const loaded = [make("A", "Old")];
        const working: EditorNode[] = [
            { ...make("A", "New"), hidden: true, openIn: "blank", extensions: { color: "red" } }
        ];
        expect(describeTrees(loaded, working)).toEqual([
            {
                nodeId: "A",
                title: "New",
                description: "Title: New; Hidden; Opens in a new tab; Field color changed"
            }
        ]);
        const shown: EditorNode[] = [{ ...make("A", "Old"), openIn: "self" }];
        const hiddenLoaded: EditorNode[] = [{ ...make("A", "Old"), hidden: true, openIn: "blank" }];
        expect(describeTrees(hiddenLoaded, shown)[0].description).toBe(
            "Shown; Opens in the same tab"
        );
    });

    it("describes a set, changed or removed URL override after the other changes", () => {
        const loaded = [make("A", "A"), make("B", "B"), make("C", "C")];
        loaded[1] = { ...loaded[1], overrides: { entryUrlTemplate: "/old" } };
        loaded[2] = { ...loaded[2], overrides: { entryUrlTemplate: "/c" } };
        const working: EditorNode[] = [
            {
                ...make("A", "A"),
                extensions: { color: "red" },
                overrides: { entryUrlTemplate: "/a" }
            },
            { ...make("B", "B"), overrides: { entryUrlTemplate: "/new" } },
            make("C", "C")
        ];
        expect(describeTrees(loaded, working)).toEqual([
            {
                nodeId: "A",
                title: "A",
                description: "Field color changed; URL override changed"
            },
            { nodeId: "B", title: "B", description: "URL override changed" },
            { nodeId: "C", title: "C", description: "URL override changed" }
        ]);
    });

    it("ignores an unchanged URL override", () => {
        const loaded: EditorNode[] = [{ ...make("A", "A"), overrides: { entryUrlTemplate: "/a" } }];
        const working: EditorNode[] = [
            { ...make("A", "A"), overrides: { entryUrlTemplate: "/a" } }
        ];
        expect(describeTrees(loaded, working)).toEqual([]);
    });

    it("ignores sync-only flags", () => {
        const working: EditorNode[] = [
            {
                ...make("A", "A"),
                changedBySync: true,
                movedBySync: true,
                needsTranslation: true,
                missingTranslation: true
            }
        ];
        expect(describeTrees([make("A", "A")], working)).toEqual([]);
    });

    it("lists working-tree order first and removed nodes last", () => {
        const loaded = names("A", "B", "C");
        const working = [make("A", "A2"), make("N", "N"), make("C", "C2")];
        expect(describeTrees(loaded, working).map(edit => edit.nodeId)).toEqual([
            "A",
            "N",
            "C",
            "B"
        ]);
    });
});

describe("unsavedEditsAsText", () => {
    it("joins the items with line breaks", () => {
        expect(
            unsavedEditsAsText([
                { nodeId: "1", title: "Blog", description: "Moved after Preise" },
                { nodeId: "2", title: "Docs", description: "Removed" }
            ])
        ).toBe("Blog — Moved after Preise\nDocs — Removed");
    });
});
