import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeType } from "~/api/contracts/index.js";
import { MenuSourceChanges } from "~/api/domain/MenuSourceChanges.js";
import type { MenuSourceChange } from "~/api/domain/MenuSourceChanges.js";
import { MenuTreeCloner } from "~/api/domain/MenuTreeCloner.js";
import type { NodeTypeLookup } from "~/api/domain/NodeTypeLookup.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NavigationMenuNodeExtension } from "~/exports/api/navigation-menus.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { GetMenuSourceChangesUseCase } from "~/api/features/GetMenuSourceChanges/abstractions.js";

interface TypeStub {
    languageAware: boolean;
    expands: boolean;
    titleRequired(): boolean;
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
    }
};

const getType: NodeTypeLookup = type =>
    stubs[type] as unknown as NavigationNodeType.Interface | undefined;

const translatableFieldIds = ["seoTitle"];
const fieldIds = ["seoTitle", "icon"];

class SeoFieldsImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("seoTitle", field => field.type("text").label("SEO title").translatable());
    }
}

const SeoFields = NavigationMenuNodeExtension.createImplementation({
    implementation: SeoFieldsImpl,
    dependencies: []
});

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

const clone = (sourceTree: NavigationMenuNode[]): NavigationMenuNode[] =>
    MenuTreeCloner.cloneTree({ sourceTree, mapped: new Map(), getType, translatableFieldIds });

const tombstoneOf = (copyNode: NavigationMenuNode): NavigationMenuNode => ({
    ...copyNode,
    excludedFromSync: true,
    children: []
});

const diff = (
    sourceTree: NavigationMenuNode[],
    copyTree: NavigationMenuNode[],
    mapped: MappedNodeData = new Map(),
    previousSourceTree?: NavigationMenuNode[]
): MenuSourceChange[] =>
    MenuSourceChanges.diff({
        sourceTree,
        copyTree,
        mapped,
        translatableFieldIds,
        previousSourceTree,
        fieldIds
    });

const source: NavigationMenuNode[] = [
    node({ id: "node-a", title: "About", data: { pageId: "p-a" } }),
    node({
        id: "node-b",
        type: "group",
        title: "Products",
        children: [node({ id: "node-b1", title: "Shoes", data: { pageId: "p-b1" } })]
    }),
    node({ id: "node-c", title: "Contact", data: { pageId: "p-c" } }),
    node({ id: "node-d", title: "Docs", data: { pageId: "p-d" } })
];

describe("MenuSourceChanges", () => {
    it("reports nothing for an unchanged copy", () => {
        expect(diff(source, clone(source))).toEqual([]);
    });

    it("reports one change of each kind in source order, removed last", () => {
        const [a, b, c, d] = source;
        const newSource = [
            { ...a, title: "About us" },
            { ...b, children: [c] },
            { ...d, openIn: "blank" as const, extensions: { icon: "star" } },
            node({ id: "node-n", title: "", targetTitle: "New", data: { pageId: "p-n" } })
        ];

        const changes = diff(
            newSource,
            clone(source),
            new Map([["node-d", { data: { pageId: "p-d-de" } }]])
        );

        expect(changes).toEqual([
            { kind: "renamed", sourceNodeId: "node-a", nodeId: "node-a", title: "About us" },
            { kind: "moved", sourceNodeId: "node-c", nodeId: "node-c", title: "Contact" },
            { kind: "relinked", sourceNodeId: "node-d", nodeId: "node-d", title: "Docs" },
            {
                kind: "settings",
                sourceNodeId: "node-d",
                nodeId: "node-d",
                title: "Docs",
                settings: ["openIn"],
                fieldIds: ["icon"]
            },
            { kind: "added", sourceNodeId: "node-n", title: "New" },
            { kind: "removed", sourceNodeId: "node-b1", nodeId: "node-b1", title: "Shoes" }
        ]);
    });

    it("reports a sibling reorder as one moved node", () => {
        const [a, b, c, d] = source;
        const changes = diff([a, b, d, c], clone(source));
        expect(changes).toHaveLength(1);
        expect(changes[0].kind).toBe("moved");
    });

    it("matches copy nodes by source node id, not by their own id", () => {
        const copy = clone(source).map(copyNode =>
            copyNode.id === "node-a" ? { ...copyNode, id: "node-other" } : copyNode
        );
        const changes = diff([{ ...source[0], title: "About us" }, ...source.slice(1)], copy);
        expect(changes).toEqual([
            { kind: "renamed", sourceNodeId: "node-a", nodeId: "node-other", title: "About us" }
        ]);
    });

    it("skips relinked for nodes with missingTranslation and for absent mappings", () => {
        const copy = clone(source).map(copyNode =>
            copyNode.id === "node-a" ? { ...copyNode, missingTranslation: true } : copyNode
        );
        const mapped = new Map([["node-a", { data: { pageId: "p-a-de" } }]]);
        expect(diff(source, copy, mapped)).toEqual([]);

        const retargeted = [{ ...source[0], data: { pageId: "p-z" } }, ...source.slice(1)];
        expect(diff(retargeted, copy, mapped)).toEqual([
            { kind: "relinked", sourceNodeId: "node-a", nodeId: "node-a", title: "About" }
        ]);
    });

    it("compares with the previous source tree rather than the copy", () => {
        const before = [{ ...source[0], extensions: { seoTitle: "Old" } }, ...source.slice(1)];
        const after = [{ ...source[0], extensions: { seoTitle: "New" } }, ...source.slice(1)];
        const copy = clone(before).map(copyNode =>
            copyNode.id === "node-c" ? { ...copyNode, hidden: true } : copyNode
        );

        expect(diff(after, copy, new Map(), before)).toEqual([
            {
                kind: "settings",
                sourceNodeId: "node-a",
                nodeId: "node-a",
                title: "About",
                settings: [],
                fieldIds: ["seoTitle"]
            }
        ]);
    });

    it("ignores copy-only nodes", () => {
        const copy = [...clone(source), node({ id: "node-own", title: "Own" })];
        expect(diff(source, copy)).toEqual([]);
    });

    it("reports nothing for a tombstoned subtree, also for an ungrouped child kept in the copy", () => {
        const group = node({
            id: "node-g",
            type: "group",
            title: "Group",
            children: [
                node({ id: "node-g1", title: "Kept", data: { pageId: "p-g1" } }),
                node({ id: "node-g2", title: "Dropped", data: { pageId: "p-g2" } })
            ]
        });
        const base = [...source, group];
        const cloned = clone(base);
        const clonedGroup = cloned[cloned.length - 1];
        const copy = [...cloned.slice(0, -1), clonedGroup.children[0], tombstoneOf(clonedGroup)];

        expect(diff(base, copy)).toEqual([]);

        const newSource = [
            ...source,
            {
                ...group,
                title: "Group renamed",
                children: [
                    node({ id: "node-g3", title: "New child", data: { pageId: "p-g3" } }),
                    group.children[0]
                ]
            }
        ];
        expect(diff(newSource, copy)).toEqual([]);
    });

    it("reports a restore-pending node and its child as added", () => {
        const cloned = clone(source);
        const copy = [
            ...cloned.filter(copyNode => copyNode.id !== "node-b"),
            { ...tombstoneOf(cloned[1]), restorePending: true as const }
        ];

        expect(diff(source, copy)).toEqual([
            { kind: "added", sourceNodeId: "node-b", title: "Products" },
            { kind: "added", sourceNodeId: "node-b1", title: "Shoes" }
        ]);
    });

    it("reports a rename of an ungrouped child, as the next sync writes it", () => {
        const group = node({
            id: "node-g",
            type: "group",
            title: "Group",
            children: [node({ id: "node-g1", title: "Kept", data: { pageId: "p-g1" } })]
        });
        const [clonedGroup] = clone([group]);
        const copy = [clonedGroup.children[0], tombstoneOf(clonedGroup)];

        const newSource = [{ ...group, children: [{ ...group.children[0], title: "Kept now" }] }];
        expect(diff(newSource, copy)).toEqual([
            { kind: "renamed", sourceNodeId: "node-g1", nodeId: "node-g1", title: "Kept now" }
        ]);
    });
});

const rootTree: NavigationMenuNode[] = [
    {
        id: "node-aaaaaa",
        type: "testPage",
        title: "About",
        data: { pageId: "page-1" },
        extensions: {},
        children: []
    }
];

describe("GetMenuSourceChangesUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
    });

    it("diffs the published root against the copy's latest tree", async () => {
        const { container } = await useHandler({
            register: c => {
                c.register(TestLinkNodeType);
                c.register(TestPageNodeType);
                c.register(SeoFields);
            }
        }).handle();
        const tree = [{ ...rootTree[0], extensions: { seoTitle: "Old" } }];
        const root = (
            await container
                .resolve(CreateMenuUseCase)
                .execute({ title: "Main", slug: "main", language: "en", tree })
        ).value!.menu;
        const copy = (
            await container
                .resolve(CreateMenuCopyUseCase)
                .execute({ menuId: root.menuId, language: "de", syncMode: "manual" })
        ).value!.menu;
        const useCase = container.resolve(GetMenuSourceChangesUseCase);

        const unpublished = await useCase.execute(copy.menuId);
        expect(unpublished.isOk()).toBe(true);
        expect(unpublished.value).toEqual([]);

        // Keeps the synced tree in a revision of its own; a draft would be overwritten below.
        await publishLatest(container, root.menuId);
        await container.resolve(UpdateMenuUseCase).execute({
            menuId: root.menuId,
            token: await tokenOf(container, root.menuId),
            tree: [{ ...rootTree[0], extensions: { seoTitle: "New" } }]
        });
        await publishLatest(container, root.menuId);

        const changed = await useCase.execute(copy.menuId);
        expect(changed.isOk()).toBe(true);
        expect(changed.value).toEqual([
            {
                kind: "settings",
                sourceNodeId: "node-aaaaaa",
                nodeId: "node-aaaaaa",
                title: "About",
                settings: [],
                fieldLabels: ["SEO title"]
            }
        ]);

        const refused = await useCase.execute(root.menuId);
        expect(refused.isFail()).toBe(true);
        expect(refused.error!.code).toBe("NavigationMenus/Menu/NotACopy");
    });
});
