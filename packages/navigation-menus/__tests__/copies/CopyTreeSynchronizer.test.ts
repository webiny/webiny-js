import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationOverridableSetting } from "~/api/contracts/index.js";
import { CopyTreeSynchronizer } from "~/api/domain/CopyTreeSynchronizer.js";
import type { CopyTreeChange } from "~/api/domain/CopyTreeChange.js";
import { MenuTreeCloner } from "~/api/domain/MenuTreeCloner.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { NodeTextHash } from "~/api/domain/NodeTextHash.js";
import type { NodeTypeLookup } from "~/api/domain/NodeTypeLookup.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestListNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";

interface TypeStub {
    languageAware: boolean;
    expands: boolean;
    overridableSettings?: NavigationOverridableSetting[];
    titleRequired(node: NavigationMenuNode): boolean;
    allowsChildren(): boolean;
}

const stubs: Record<string, TypeStub> = {
    group: {
        languageAware: true,
        expands: false,
        titleRequired: () => true,
        allowsChildren: () => true
    },
    testPage: {
        languageAware: true,
        expands: false,
        titleRequired: () => false,
        allowsChildren: () => true
    },
    testLink: {
        languageAware: false,
        expands: false,
        overridableSettings: [{ overrideKey: "prefix", settingKey: "test.template" }],
        titleRequired: () => false,
        allowsChildren: () => true
    },
    testList: {
        languageAware: false,
        expands: true,
        titleRequired: node => node.expandPlacement !== "inline",
        allowsChildren: () => false
    }
};

const getType: NodeTypeLookup = type =>
    stubs[type] as unknown as NavigationNodeType.Interface | undefined;

const translatableFieldIds = ["seoTitle"];

interface NodeInput extends Partial<NavigationMenuNode> {
    id: string;
}

const node = (partial: NodeInput): NavigationMenuNode => ({
    type: "testPage",
    data: {},
    extensions: {},
    children: [],
    ...partial
});

/** A fresh clone of the source, as the copy holds it right after cloning. */
const clone = (sourceTree: NavigationMenuNode[]): NavigationMenuNode[] =>
    MenuTreeCloner.cloneTree({ sourceTree, mapped: new Map(), getType, translatableFieldIds });

const tombstoneOf = (copyNode: NavigationMenuNode): NavigationMenuNode => ({
    ...copyNode,
    excludedFromSync: true,
    children: []
});

interface SyncOptions {
    mapped?: MappedNodeData;
    previousSourceTree?: NavigationMenuNode[];
    getType?: NodeTypeLookup;
}

const sync = (
    sourceTree: NavigationMenuNode[],
    copyTree: NavigationMenuNode[],
    options: SyncOptions = {}
): CopyTreeChange => {
    let counter = 0;
    return CopyTreeSynchronizer.sync({
        sourceTree,
        previousSourceTree: options.previousSourceTree,
        copyTree,
        mapped: options.mapped ?? new Map(),
        getType: options.getType ?? getType,
        translatableFieldIds,
        createNodeId: () => `node-new${++counter}`
    });
};

const ids = (tree: NavigationMenuNode[]): string[] => tree.map(item => item.id);

const get = (tree: NavigationMenuNode[], id: string): NavigationMenuNode => {
    const found = MenuTree.flatten(tree).find(node => node.id === id);
    if (!found) {
        throw new Error(`Node ${id} not found.`);
    }
    return found;
};

describe("CopyTreeSynchronizer", () => {
    it("keeps a translated title on a source data change and marks the node changed by sync", () => {
        const source = [
            node({
                id: "node-p1",
                title: "Home",
                data: { pageId: "en-1" },
                targetTitle: "Home page",
                extensions: { icon: "a" }
            })
        ];
        const [copied] = clone(source);
        const copy = [{ ...copied, title: "Startseite", needsTranslation: undefined }];

        const newSource = [{ ...source[0], data: { pageId: "en-2" }, extensions: { icon: "b" } }];
        const result = sync(newSource, copy, {
            mapped: new Map([["node-p1", { data: { pageId: "de-2" }, title: "Startseite neu" }]])
        });

        const synced = get(result.tree, "node-p1");
        expect(result.changed).toBe(true);
        expect(synced.title).toBe("Startseite");
        expect(synced.data).toEqual({ pageId: "de-2" });
        expect(synced.targetTitle).toBe("Startseite neu");
        expect(synced.extensions).toEqual({ icon: "b" });
        expect(synced.changedBySync).toBe(true);
        expect(synced.needsTranslation).toBeUndefined();
    });

    it("flags a source title change with needsTranslation and sourceTitleBefore", () => {
        const source = [node({ id: "node-p1", type: "group", title: "About" })];
        const [copied] = clone(source);
        const copy = [{ ...copied, title: "Über uns", needsTranslation: undefined }];

        const newSource = [{ ...source[0], title: "About us" }];
        const result = sync(newSource, copy, { previousSourceTree: source });

        const synced = get(result.tree, "node-p1");
        expect(synced.title).toBe("Über uns");
        expect(synced.needsTranslation).toBe(true);
        expect(synced.sourceTitleBefore).toBe("About");
        expect(synced.sourceTextHash).toBe(
            NodeTextHash.from(newSource[0], translatableFieldIds).toString()
        );
        expect(synced.changedBySync).toBe(true);
    });

    it("an untranslated title follows a source rename and keeps the flags", () => {
        const source = [node({ id: "node-p1", type: "group", title: "About" })];
        const copy = clone(source);

        const newSource = [{ ...source[0], title: "About us" }];
        const result = sync(newSource, copy, { previousSourceTree: source });

        const synced = get(result.tree, "node-p1");
        expect(synced.title).toBe("About us");
        expect(synced.needsTranslation).toBe(true);
        expect(synced.sourceTitleBefore).toBe("About");
        expect(synced.sourceTextHash).toBe(
            NodeTextHash.from(newSource[0], translatableFieldIds).toString()
        );
        expect(synced.changedBySync).toBe(true);
    });

    it("an untranslated title follows a cleared source title to no title and stays flagged", () => {
        const source = [node({ id: "node-p1", type: "testPage", title: "About" })];
        const copy = clone(source);

        const newSource = [{ ...source[0], title: undefined }];
        const result = sync(newSource, copy, { previousSourceTree: source });

        const synced = get(result.tree, "node-p1");
        expect(synced.title).toBeUndefined();
        expect(synced.needsTranslation).toBe(true);
        expect(synced.sourceTitleBefore).toBe("About");
        expect(synced.changedBySync).toBe(true);
    });

    it("keeps an untranslated title that differs from the source title before the change", () => {
        const source = [node({ id: "node-p1", type: "group", title: "About" })];
        const [copied] = clone(source);
        const copy = [{ ...copied, title: "Über uns" }];

        const newSource = [{ ...source[0], title: "About us" }];
        const result = sync(newSource, copy, { previousSourceTree: source });

        const synced = get(result.tree, "node-p1");
        expect(synced.title).toBe("Über uns");
        expect(synced.needsTranslation).toBe(true);
        expect(synced.sourceTitleBefore).toBe("About");
    });

    it("keeps a translated title equal to the source title before the change", () => {
        const source = [node({ id: "node-p1", type: "group", title: "About" })];
        const [copied] = clone(source);
        const copy = [{ ...copied, needsTranslation: undefined }];

        const newSource = [{ ...source[0], title: "About us" }];
        const result = sync(newSource, copy, { previousSourceTree: source });

        const synced = get(result.tree, "node-p1");
        expect(synced.title).toBe("About");
        expect(synced.needsTranslation).toBe(true);
        expect(synced.sourceTitleBefore).toBe("About");
    });

    it("keeps an untranslated title when the source title before the change is unknown", () => {
        const source = [node({ id: "node-p1", type: "group", title: "About" })];
        const copy = clone(source);

        const newSource = [{ ...source[0], title: "About us" }];
        const result = sync(newSource, copy);

        const synced = get(result.tree, "node-p1");
        expect(synced.title).toBe("About");
        expect(synced.needsTranslation).toBe(true);
        expect(synced.sourceTitleBefore).toBeUndefined();
    });

    it("adds a new titled source node flagged", () => {
        const source = [node({ id: "node-a1", type: "group", title: "A" })];
        const copy = clone(source);
        const added = node({ id: "node-b1", type: "group", title: "B" });

        const result = sync([...source, added], copy);

        expect(ids(result.tree)).toEqual(["node-a1", "node-b1"]);
        const synced = get(result.tree, "node-b1");
        expect(synced.sourceNodeId).toBe("node-b1");
        expect(synced.title).toBe("B");
        expect(synced.needsTranslation).toBe(true);
        expect(synced.changedBySync).toBe(true);
    });

    it("adds a new titleless testPage with a mapping unflagged, changed by sync", () => {
        const source = [node({ id: "node-a1", type: "group", title: "A" })];
        const copy = clone(source);
        const added = node({ id: "node-b1", data: { pageId: "en-1" } });

        const result = sync([...source, added], copy, {
            mapped: new Map([["node-b1", { data: { pageId: "de-1" } }]])
        });

        const synced = get(result.tree, "node-b1");
        expect(synced.data).toEqual({ pageId: "de-1" });
        expect(synced.needsTranslation).toBeUndefined();
        expect(synced.missingTranslation).toBeUndefined();
        expect(synced.changedBySync).toBe(true);
    });

    it("removes a node whose source node is gone", () => {
        const source = [
            node({ id: "node-a1", type: "group", title: "A" }),
            node({ id: "node-b1", type: "group", title: "B" })
        ];
        const copy = clone(source);

        const result = sync([source[0]], copy);

        expect(ids(result.tree)).toEqual(["node-a1"]);
        expect(result.changed).toBe(true);
    });

    it("follows a source reorder", () => {
        const source = [node({ id: "node-a1" }), node({ id: "node-b1" }), node({ id: "node-c1" })];
        const copy = clone(source);

        const result = sync([source[2], source[0], source[1]], copy);

        expect(ids(result.tree)).toEqual(["node-c1", "node-a1", "node-b1"]);
        expect(get(result.tree, "node-c1").changedBySync).toBe(true);
        expect(get(result.tree, "node-a1").changedBySync).toBeUndefined();
        expect(get(result.tree, "node-b1").changedBySync).toBeUndefined();
    });

    it("moves copy-only nodes under a removed source parent up, in place", () => {
        const source = [
            node({ id: "node-x1" }),
            node({ id: "node-r1", type: "group", title: "R" }),
            node({ id: "node-y1" })
        ];
        const [x, r, y] = clone(source);
        const copy = [
            x,
            {
                ...r,
                children: [
                    node({ id: "node-co1", type: "testLink" }),
                    node({ id: "node-co2", type: "testLink" })
                ]
            },
            y
        ];

        const result = sync([source[0], source[2]], copy);

        expect(ids(result.tree)).toEqual(["node-x1", "node-co1", "node-co2", "node-y1"]);
        for (const id of ["node-co1", "node-co2"]) {
            expect(get(result.tree, id).movedBySync).toBe(true);
            expect(get(result.tree, id).changedBySync).toBe(true);
        }
    });

    it("moves a copy-only child of a node that became a list node out, right after it", () => {
        const source = [node({ id: "node-l1", title: "Pages" }), node({ id: "node-y1" })];
        const [l, y] = clone(source);
        const copy = [{ ...l, children: [node({ id: "node-co1", type: "testLink" })] }, y];

        const newSource = [{ ...source[0], type: "testList" }, source[1]];
        const result = sync(newSource, copy);

        expect(ids(result.tree)).toEqual(["node-l1", "node-co1", "node-y1"]);
        expect(get(result.tree, "node-l1").children).toEqual([]);
        expect(get(result.tree, "node-l1").type).toBe("testList");
        expect(get(result.tree, "node-co1").movedBySync).toBe(true);
    });

    it("does not add a new source child under a tombstone", () => {
        const source = [
            node({ id: "node-g1", type: "group", title: "G", children: [node({ id: "node-a1" })] })
        ];
        const copy = clone(source).map(tombstoneOf);

        const newSource = [
            { ...source[0], children: [...source[0].children, node({ id: "node-b1" })] }
        ];
        const result = sync(newSource, copy);

        expect(ids(result.tree)).toEqual(["node-g1"]);
        expect(result.tree[0].excludedFromSync).toBe(true);
        expect(MenuTree.flatten(result.tree).find(node => node.id === "node-b1")).toBeUndefined();
        expect(result.changed).toBe(false);
    });

    it("keeps ungrouped children in place, translated, with their group tombstoned", () => {
        const source = [
            node({
                id: "node-g1",
                type: "group",
                title: "G",
                children: [
                    node({ id: "node-a1", title: "A", data: { pageId: "en-a" } }),
                    node({ id: "node-b1", title: "B" })
                ]
            })
        ];
        const [group] = clone(source);
        const [a, b] = group.children;
        const copy = [
            { ...a, title: "A-de", needsTranslation: undefined },
            { ...b, title: "B-de", needsTranslation: undefined },
            tombstoneOf(group)
        ];

        const unchanged = sync(source, copy);
        expect(unchanged.changed).toBe(false);

        const newSource = [
            {
                ...source[0],
                children: [
                    { ...source[0].children[0], data: { pageId: "en-a2" } },
                    source[0].children[1]
                ]
            }
        ];
        const result = sync(newSource, copy, {
            mapped: new Map([["node-a1", { data: { pageId: "de-a2" } }]])
        });

        expect(ids(result.tree)).toEqual(["node-a1", "node-b1", "node-g1"]);
        expect(get(result.tree, "node-a1").title).toBe("A-de");
        expect(get(result.tree, "node-a1").data).toEqual({ pageId: "de-a2" });
        expect(get(result.tree, "node-a1").movedBySync).toBeUndefined();
        expect(get(result.tree, "node-b1").title).toBe("B-de");
        expect(get(result.tree, "node-b1").movedBySync).toBeUndefined();
    });

    it("gives a tree the system validator accepts when a tombstone's former parent becomes a list", async () => {
        const { container } = await useHandler({
            register: c => {
                c.register(TestPageNodeType);
                c.register(TestListNodeType);
                c.register(TestLinkNodeType);
            }
        }).handle();
        const registry = container.resolve(NodeTypeRegistry);
        const validator = container.resolve(MenuTreeValidator);
        const realGetType: NodeTypeLookup = type => registry.get(type);

        const source = [
            node({
                id: "node-g1",
                type: "group",
                title: "G",
                children: [node({ id: "node-a1", data: { pageId: "en-a" } })]
            }),
            node({ id: "node-b1", data: { pageId: "en-b" } })
        ];
        const [group, b] = clone(source);
        const copy = [
            {
                ...group,
                title: "G-de",
                children: [node({ id: "node-co1", type: "testLink", data: { url: "/x" } })]
            },
            b,
            tombstoneOf(group.children[0])
        ];

        const newSource = [
            node({ id: "node-g1", type: "testList", title: "G" }),
            node({ id: "node-a1", data: { pageId: "en-a" } }),
            source[1]
        ];
        const result = sync(newSource, copy, { getType: realGetType });

        expect(ids(result.tree)).toEqual(["node-g1", "node-co1", "node-b1", "node-a1"]);
        expect(result.tree[3].excludedFromSync).toBe(true);
        expect(await validator.execute({ tree: result.tree, mode: "system" })).toEqual([]);
    });

    it("drops a tombstone whose source node is gone", () => {
        const source = [node({ id: "node-a1" }), node({ id: "node-b1" })];
        const [a, b] = clone(source);
        const copy = [a, tombstoneOf(b)];

        const result = sync([source[0]], copy);

        expect(ids(result.tree)).toEqual(["node-a1"]);
        expect(result.changed).toBe(true);
    });

    it("re-adds the source node of a restore-pending tombstone with the source node's id", () => {
        const source = [
            node({ id: "node-a1" }),
            node({ id: "node-g1", type: "group", title: "G", children: [node({ id: "node-c1" })] })
        ];
        const [a, g] = clone(source);
        const copy: NavigationMenuNode[] = [a, { ...tombstoneOf(g), restorePending: true }];

        const result = sync(source, copy);

        expect(ids(result.tree)).toEqual(["node-a1", "node-g1"]);
        const restored = get(result.tree, "node-g1");
        expect(restored.excludedFromSync).toBeUndefined();
        expect(restored.restorePending).toBeUndefined();
        expect(restored.sourceNodeId).toBe("node-g1");
        expect(restored.changedBySync).toBe(true);
        expect(ids(restored.children)).toEqual(["node-c1"]);
        expect(result.changed).toBe(true);
    });

    it("drops a restore-pending tombstone whose source node is gone", () => {
        const source = [node({ id: "node-a1" }), node({ id: "node-b1" })];
        const [a, b] = clone(source);
        const copy: NavigationMenuNode[] = [a, { ...tombstoneOf(b), restorePending: true }];

        const result = sync([source[0]], copy);

        expect(ids(result.tree)).toEqual(["node-a1"]);
        expect(result.changed).toBe(true);
    });

    it("gives a titleless node of a type that now needs a title the source title", () => {
        const source = [
            node({ id: "node-l1", type: "testList", title: "Products", expandPlacement: "inline" })
        ];
        const [copied] = clone(source);
        const copy = [{ ...copied, title: undefined, needsTranslation: undefined }];

        const newSource = [{ ...source[0], expandPlacement: "children" as const }];
        const result = sync(newSource, copy);

        const synced = get(result.tree, "node-l1");
        expect(synced.title).toBe("Products");
        expect(synced.needsTranslation).toBe(true);
        expect(synced.changedBySync).toBe(true);
    });

    it("keeps source data with missingTranslation on a null mapping, clears it on a match", () => {
        const source = [node({ id: "node-p1", data: { pageId: "en-1" }, targetTitle: "About us" })];
        const [copied] = clone(source);
        const copy = [{ ...copied, targetTitle: "About" }];

        const missing = sync(source, copy, { mapped: new Map([["node-p1", null]]) });
        expect(get(missing.tree, "node-p1").data).toEqual({ pageId: "en-1" });
        expect(get(missing.tree, "node-p1").targetTitle).toBe("About us");
        expect(get(missing.tree, "node-p1").missingTranslation).toBe(true);

        const found = sync(source, missing.tree, {
            mapped: new Map([["node-p1", { data: { pageId: "de-1" } }]])
        });
        expect(get(found.tree, "node-p1").data).toEqual({ pageId: "de-1" });
        expect(get(found.tree, "node-p1").targetTitle).toBeUndefined();
        expect(get(found.tree, "node-p1").missingTranslation).toBeUndefined();
    });

    it("keeps only the override keys a new type lists", () => {
        const source = [node({ id: "node-l1", type: "testPage" })];
        const [copied] = clone(source);
        const copy = [{ ...copied, overrides: { prefix: "/de", other: 1 } }];

        const result = sync([{ ...source[0], type: "testLink" }], copy);

        expect(get(result.tree, "node-l1").overrides).toEqual({ prefix: "/de" });
    });

    it("gives a new source node a new id when its source id is used in the copy", () => {
        const source = [node({ id: "node-a1" })];
        const copy = [...clone(source), node({ id: "node-b1", type: "testLink" })];

        const result = sync([...source, node({ id: "node-b1" })], copy);

        const added = result.tree.find(item => item.sourceNodeId === "node-b1");
        expect(added?.id).toBe("node-new1");
        expect(get(result.tree, "node-b1").sourceNodeId).toBeUndefined();
    });

    it("keeps a second node linked to the same source node as a copy-only node", () => {
        const source = [
            node({ id: "node-a1", type: "group", title: "A" }),
            node({ id: "node-b1" })
        ];
        const [a, b] = clone(source);
        const duplicate = { ...a, id: "node-d1", title: "A-de" };
        const copy = [a, b, duplicate];

        const result = sync(source, copy);

        expect(ids(result.tree)).toEqual(["node-a1", "node-b1", "node-d1"]);
        expect(get(result.tree, "node-a1").sourceNodeId).toBe("node-a1");
        const kept = get(result.tree, "node-d1");
        expect(kept.title).toBe("A-de");
        expect(kept.sourceNodeId).toBeUndefined();
        expect(kept.sourceTextHash).toBeUndefined();
        expect(kept.needsTranslation).toBeUndefined();
        expect(kept.movedBySync).toBeUndefined();
        expect(kept.changedBySync).toBe(true);
        expect(sync(source, result.tree).changed).toBe(false);
    });

    it("keeps a second node linked to a tombstoned source node as a copy-only node", () => {
        const source = [
            node({ id: "node-g1", type: "group", title: "G", children: [node({ id: "node-a1" })] })
        ];
        const [group] = clone(source);
        const [a] = group.children;
        const copy = [a, { ...a, id: "node-d1" }, tombstoneOf(group)];

        const result = sync(source, copy);

        expect(ids(result.tree)).toEqual(["node-a1", "node-d1", "node-g1"]);
        expect(get(result.tree, "node-a1").sourceNodeId).toBe("node-a1");
        expect(get(result.tree, "node-d1").sourceNodeId).toBeUndefined();
        expect(get(result.tree, "node-d1").movedBySync).toBeUndefined();
    });

    it("clears sourceTitleBefore on a text change without a known title change", () => {
        const source = [node({ id: "node-p1", type: "group", title: "About" })];
        const [copied] = clone(source);
        const copy = [
            {
                ...copied,
                title: "Über uns",
                needsTranslation: true,
                sourceTitleBefore: "Old",
                sourceTextHash: "stale"
            }
        ];
        const newSource = [{ ...source[0], extensions: { seoTitle: "About page" } }];

        const known = sync(newSource, copy, { previousSourceTree: source });
        expect(get(known.tree, "node-p1").needsTranslation).toBe(true);
        expect(get(known.tree, "node-p1").sourceTitleBefore).toBeUndefined();

        const unknown = sync(newSource, copy);
        expect(get(unknown.tree, "node-p1").sourceTitleBefore).toBeUndefined();
    });

    it("moves a copy-only grandchild under two removed linked levels up, in place", () => {
        const source = [
            node({ id: "node-x1" }),
            node({
                id: "node-r1",
                type: "group",
                title: "R1",
                children: [node({ id: "node-r2", type: "group", title: "R2" })]
            }),
            node({ id: "node-y1" })
        ];
        const [x, r1, y] = clone(source);
        const [r2] = r1.children;
        const copy = [
            x,
            {
                ...r1,
                children: [{ ...r2, children: [node({ id: "node-co1", type: "testLink" })] }]
            },
            y
        ];

        const result = sync([source[0], source[2]], copy);

        expect(ids(result.tree)).toEqual(["node-x1", "node-co1", "node-y1"]);
        expect(get(result.tree, "node-co1").movedBySync).toBe(true);
    });

    it("keeps a copy-only node without a previous sibling first", () => {
        const source = [node({ id: "node-a1" }), node({ id: "node-b1" })];
        const copy = [node({ id: "node-co1", type: "testLink" }), ...clone(source)];

        const result = sync([source[1], source[0]], copy);

        expect(ids(result.tree)).toEqual(["node-co1", "node-b1", "node-a1"]);
        expect(get(result.tree, "node-co1").movedBySync).toBeUndefined();
        expect(get(result.tree, "node-co1").changedBySync).toBeUndefined();
    });

    it("moves a linked node of a tombstoned source subtree up when its copy parent is gone", () => {
        const source = [
            node({ id: "node-g1", type: "group", title: "G", children: [node({ id: "node-a1" })] }),
            node({ id: "node-p1", type: "group", title: "P" })
        ];
        const [group, p] = clone(source);
        const [a] = group.children;
        const copy = [{ ...p, children: [a] }, tombstoneOf(group)];

        const result = sync([source[0]], copy);

        expect(ids(result.tree)).toEqual(["node-a1", "node-g1"]);
        expect(get(result.tree, "node-a1").sourceNodeId).toBe("node-a1");
        expect(get(result.tree, "node-a1").movedBySync).toBe(true);
    });

    it("reports no change when the result is synced again", () => {
        const source = [
            node({ id: "node-x1" }),
            node({
                id: "node-r1",
                type: "group",
                title: "R",
                children: [node({ id: "node-c1", data: { pageId: "en-c" } })]
            }),
            node({ id: "node-l1", title: "Pages" }),
            node({ id: "node-t1", title: "T" })
        ];
        const [x, r, l, t] = clone(source);
        const copy = [
            x,
            { ...r, children: [...r.children, node({ id: "node-co1", type: "testLink" })] },
            { ...l, children: [node({ id: "node-co2", type: "testLink" })] },
            node({ id: "node-b1", type: "testLink" }),
            tombstoneOf(t)
        ];
        const newSource = [
            { ...source[2], type: "testList" },
            node({ id: "node-c1", data: { pageId: "en-c" } }),
            source[0],
            node({ id: "node-b1", type: "group", title: "New" }),
            { ...source[3], title: "T2" }
        ];
        const mapped: MappedNodeData = new Map([
            ["node-c1", { data: { pageId: "de-c" } }],
            ["node-x1", null]
        ]);

        const first = sync(newSource, copy, { mapped, previousSourceTree: source });
        expect(first.changed).toBe(true);

        const second = sync(newSource, first.tree, { mapped, previousSourceTree: source });
        expect(second.changed).toBe(false);
        expect(second.tree).toEqual(first.tree);
    });

    it("a source targetTitle change alone is not a change", () => {
        const source = [node({ id: "node-p1", targetTitle: "Old" })];
        const copy = clone(source);

        const result = sync([{ ...source[0], targetTitle: "New" }], copy);

        expect(get(result.tree, "node-p1").targetTitle).toBe("New");
        expect(result.changed).toBe(false);
        expect(get(result.tree, "node-p1").changedBySync).toBeUndefined();
    });
});
