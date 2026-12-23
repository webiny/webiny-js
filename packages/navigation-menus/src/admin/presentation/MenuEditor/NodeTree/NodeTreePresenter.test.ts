import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { autorun } from "mobx";
import { observable } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import type { NodeDto } from "@webiny/admin-ui";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { CopyFilterResult } from "~/admin/presentation/MenuEditor/CopyEditor/CopyTreeReview.js";
import type { CopyTreeFilter } from "~/admin/presentation/MenuEditor/CopyEditor/CopyTreeReview.js";
import type { GeneratedRowsVm } from "~/admin/presentation/MenuEditor/GeneratedRows/abstractions.js";
import type { EditorDialog } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { EditorNodeType } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { NodeTreePresenter } from "./NodeTreePresenter.js";
import { TreeDropRejected } from "./TreeDropRejected.js";

interface IEditorState {
    tree: EditorNode[];
    selectedId: string | null;
    expandedIds: string[];
    nodeTypes: EditorNodeType[];
    canEdit: boolean;
    readOnly: boolean;
    saving: boolean;
    moveDisabledReason: string | null;
    filterIds: string[] | null;
    search: string;
    dialog: EditorDialog | null;
    title: string;
    isCopy: boolean;
    detailsOpen: boolean;
    revisionsOpen: boolean;
    generated: GeneratedRowsVm;
    reviewActive: boolean;
    copyFilter: CopyTreeFilter;
    copyFilterResult: CopyFilterResult | null;
}

interface IEditorFake {
    editor: MenuEditorPresenter.Interface;
    state: IEditorState;
    select: Mock;
    setExpandedIds: Mock;
    moveSelected: Mock;
    selectSibling: Mock;
    moveNodeTo: Mock;
}

type Row = NodeDto<EditorTreeRowData>;

const node = (
    id: string,
    title: string,
    children: EditorNode[] = [],
    extra: Partial<EditorNode> = {}
): EditorNode => ({
    id,
    type: "group",
    title,
    data: {},
    extensions: {},
    children,
    ...extra
});

/** About(Company(PLC partners)), News (a list), Legacy (unknown type, one child), Contact. */
const createTree = (): EditorNode[] => [
    node("about", "About", [
        node("company", "Company", [node("plc", "PLC partners", [], { type: "external" })])
    ]),
    node("news", "News", [], { type: "testList" }),
    node("legacy", "Legacy", [node("old", "Old")], { type: "removedType" }),
    node("contact", "Contact", [], { type: "external" })
];

const nodeType = (type: string, label: string, expands: boolean): EditorNodeType => ({
    type,
    label,
    group: null,
    expands,
    icon: null,
    description: null,
    config: null,
    overridableSettings: []
});

const NODE_TYPES: EditorNodeType[] = [
    nodeType("group", "Group", false),
    nodeType("external", "External link", false),
    nodeType("testList", "Test list", true)
];

const emptyGenerated = (): GeneratedRowsVm => ({
    rows: {},
    queryErrors: {},
    readAt: {},
    loadingIds: [],
    failedIds: [],
    lastCounts: {}
});

const createEditor = (overrides: Partial<IEditorState> = {}): IEditorFake => {
    const state = observable.object<IEditorState>(
        {
            tree: createTree(),
            selectedId: null,
            expandedIds: [],
            nodeTypes: NODE_TYPES,
            canEdit: true,
            readOnly: false,
            saving: false,
            moveDisabledReason: null,
            filterIds: null,
            search: "",
            dialog: null,
            title: "Main menu",
            isCopy: false,
            detailsOpen: false,
            revisionsOpen: false,
            generated: emptyGenerated(),
            reviewActive: false,
            copyFilter: "all",
            copyFilterResult: null,
            ...overrides
        },
        {},
        { deep: false }
    );
    const select = vi.fn((id: string | null) => {
        runInAction(() => {
            state.selectedId = id;
        });
    });
    const setExpandedIds = vi.fn((ids: string[]) => {
        runInAction(() => {
            state.expandedIds = ids;
        });
    });
    const moveSelected = vi.fn(() => true);
    const selectSibling = vi.fn(() => true);
    const moveNodeTo = vi.fn(() => true);
    const editor = {
        get vm() {
            return {
                tree: state.tree,
                selectedId: state.selectedId,
                expandedIds: state.expandedIds,
                nodeTypes: state.nodeTypes,
                canEdit: state.canEdit,
                readOnly: state.readOnly,
                saving: state.saving,
                moveDisabledReason: state.moveDisabledReason,
                filterIds: state.filterIds,
                search: state.search,
                dialog: state.dialog,
                title: state.title,
                isCopy: state.isCopy
            };
        },
        generated: {
            get vm() {
                return state.generated;
            }
        },
        build: {
            get vm() {
                return { detailsOpen: state.detailsOpen, nodeIssues: {} };
            }
        },
        revisions: {
            get vm() {
                return { open: state.revisionsOpen };
            }
        },
        copyEditor: {
            get vm() {
                return {
                    reviewActive: state.reviewActive,
                    filter: state.copyFilter,
                    editable: false
                };
            },
            filter: () => state.copyFilterResult
        },
        hasFixErrors: () => false,
        isIncomplete: () => false,
        nodeLabel: (item: EditorNode) => item.title || item.targetTitle || item.type,
        select,
        setExpandedIds,
        moveSelected,
        selectSibling,
        moveNodeTo
    } as unknown as MenuEditorPresenter.Interface;
    return { editor, state, select, setExpandedIds, moveSelected, selectSibling, moveNodeTo };
};

const setup = (overrides: Partial<IEditorState> = {}) => {
    const fake = createEditor(overrides);
    const presenter = new NodeTreePresenter(fake.editor);
    return { ...fake, presenter };
};

const change = (state: IEditorState, patch: Partial<IEditorState>): void => {
    runInAction(() => {
        Object.assign(state, patch);
    });
};

const nodeRow = (id: string, parentId: string): Row => ({
    id,
    label: id,
    parentId,
    data: { kind: "node", nodeId: id }
});

const generatedRow = (listId: string, key: string, parentId: string): Row => ({
    id: `gen:${listId}:${key}`,
    label: key,
    parentId,
    data: { kind: "generated", nodeId: listId }
});

const showAllRow = (listId: string, parentId: string): Row => ({
    id: `all:${listId}`,
    label: "Show all (12)",
    parentId,
    data: { kind: "showAll", nodeId: listId }
});

/**
 * The tree after dropping "x" at the top level after an inline list "news" (with its generated
 * rows and show-all row at the top level) and before "c"; "x" came from inside "a".
 */
const createDroppedTree = (): Row[] => [
    nodeRow("a", "0"),
    nodeRow("b", "a"),
    nodeRow("news", "0"),
    generatedRow("news", "one", "0"),
    generatedRow("news", "two", "0"),
    showAllRow("news", "0"),
    nodeRow("x", "0"),
    nodeRow("c", "0")
];

describe("NodeTreePresenter", () => {
    describe("handleTreeKey", () => {
        it("runs ArrowDown on the selected row and prevents its default when it acts", () => {
            const { presenter, selectSibling } = setup({ selectedId: "about" });

            expect(presenter.handleTreeKey({ key: "ArrowDown", altKey: false })).toBe(true);
            expect(selectSibling).toHaveBeenCalledWith("next");
        });

        it("runs ArrowUp as the previous sibling", () => {
            const { presenter, selectSibling } = setup({ selectedId: "news" });

            expect(presenter.handleTreeKey({ key: "ArrowUp", altKey: false })).toBe(true);
            expect(selectSibling).toHaveBeenCalledWith("previous");
        });

        it("leaves Tab and Shift+Tab to the browser, so focus leaves the tree", () => {
            const { presenter, selectSibling, setExpandedIds, moveSelected } = setup({
                selectedId: "news"
            });

            expect(presenter.handleTreeKey({ key: "Tab", altKey: false })).toBe(false);
            expect(selectSibling).not.toHaveBeenCalled();
            expect(setExpandedIds).not.toHaveBeenCalled();
            expect(moveSelected).not.toHaveBeenCalled();
        });

        it("indents with Alt+ArrowRight and outdents with Alt+ArrowLeft, not opening or closing", () => {
            const { presenter, moveSelected, setExpandedIds } = setup({ selectedId: "news" });

            expect(presenter.handleTreeKey({ key: "ArrowRight", altKey: true })).toBe(true);
            expect(presenter.handleTreeKey({ key: "ArrowLeft", altKey: true })).toBe(true);

            expect(moveSelected.mock.calls).toEqual([["indent"], ["outdent"]]);
            expect(setExpandedIds).not.toHaveBeenCalled();
        });

        it("prevents the default of Alt+arrows even when the node cannot move (no browser Back)", () => {
            const { presenter, moveSelected, setExpandedIds } = setup({
                selectedId: "about",
                expandedIds: ["about"]
            });
            moveSelected.mockReturnValue(false);

            expect(presenter.handleTreeKey({ key: "ArrowLeft", altKey: true })).toBe(true);
            expect(presenter.handleTreeKey({ key: "ArrowRight", altKey: true })).toBe(true);
            expect(presenter.handleTreeKey({ key: "ArrowUp", altKey: true })).toBe(true);

            expect(moveSelected.mock.calls).toEqual([["outdent"], ["indent"], ["up"]]);
            expect(setExpandedIds).not.toHaveBeenCalled();
        });

        it("reorders with Alt+ArrowUp and Alt+ArrowDown", () => {
            const { presenter, moveSelected } = setup({ selectedId: "news" });

            expect(presenter.handleTreeKey({ key: "ArrowUp", altKey: true })).toBe(true);
            expect(presenter.handleTreeKey({ key: "ArrowDown", altKey: true })).toBe(true);

            expect(moveSelected.mock.calls).toEqual([["up"], ["down"]]);
        });

        it("closes an open row with ArrowLeft and lets it through on a closed one", () => {
            const { presenter, setExpandedIds, state } = setup({
                selectedId: "about",
                expandedIds: ["company", "about"]
            });

            expect(presenter.handleTreeKey({ key: "ArrowLeft", altKey: false })).toBe(true);
            expect(state.expandedIds).toEqual(["company"]);
            expect(presenter.handleTreeKey({ key: "ArrowLeft", altKey: false })).toBe(false);
            expect(setExpandedIds).toHaveBeenCalledTimes(1);
        });

        it("lets ArrowDown through on the last row", () => {
            const { presenter, selectSibling } = setup({ selectedId: "contact" });
            selectSibling.mockReturnValue(false);

            expect(presenter.handleTreeKey({ key: "ArrowDown", altKey: false })).toBe(false);
        });

        it("expands a focused collapsed list node with ArrowRight", () => {
            const { presenter, setExpandedIds } = setup({
                selectedId: "news",
                expandedIds: ["about"]
            });

            expect(presenter.handleTreeKey({ key: "ArrowRight", altKey: false })).toBe(true);
            expect(setExpandedIds).toHaveBeenCalledWith(["about", "news"]);
        });

        it("expands a collapsed row with children with ArrowRight, not an open one", () => {
            const { presenter, setExpandedIds } = setup({ selectedId: "about" });

            expect(presenter.handleTreeKey({ key: "ArrowRight", altKey: false })).toBe(true);
            expect(presenter.handleTreeKey({ key: "ArrowRight", altKey: false })).toBe(false);
            expect(setExpandedIds).toHaveBeenCalledTimes(1);
        });

        it("lets ArrowRight through on a leaf, on a list node without canEdit and without a selection", () => {
            const leaf = setup({ selectedId: "contact" });
            expect(leaf.presenter.handleTreeKey({ key: "ArrowRight", altKey: false })).toBe(false);

            const noEdit = setup({ selectedId: "news", canEdit: false });
            expect(noEdit.presenter.handleTreeKey({ key: "ArrowRight", altKey: false })).toBe(
                false
            );

            const none = setup();
            expect(none.presenter.handleTreeKey({ key: "ArrowRight", altKey: false })).toBe(false);
            expect(none.presenter.handleTreeKey({ key: "ArrowLeft", altKey: false })).toBe(false);

            expect(leaf.setExpandedIds).not.toHaveBeenCalled();
            expect(noEdit.setExpandedIds).not.toHaveBeenCalled();
            expect(none.setExpandedIds).not.toHaveBeenCalled();
        });

        it("does nothing while a dialog, the build details or the revisions drawer is open", () => {
            const blockers: Array<Partial<IEditorState>> = [
                { dialog: { kind: "addNode", parentId: null, positionText: "" } },
                { detailsOpen: true },
                { revisionsOpen: true }
            ];
            for (const blocker of blockers) {
                const { presenter, selectSibling, setExpandedIds, moveSelected } = setup({
                    selectedId: "about",
                    expandedIds: ["about"],
                    ...blocker
                });

                expect(presenter.handleTreeKey({ key: "ArrowDown", altKey: false })).toBe(false);
                expect(presenter.handleTreeKey({ key: "ArrowLeft", altKey: false })).toBe(false);
                // Alt+arrows still prevent the default, so the browser's Back never fires.
                expect(presenter.handleTreeKey({ key: "ArrowUp", altKey: true })).toBe(true);

                expect(selectSibling).not.toHaveBeenCalled();
                expect(setExpandedIds).not.toHaveBeenCalled();
                expect(moveSelected).not.toHaveBeenCalled();
            }
        });
    });

    describe("drop", () => {
        it("moves the node to the translated top level position", () => {
            const { presenter, moveNodeTo } = setup();

            presenter.drop(createDroppedTree(), { dragSourceId: "x", dropTargetId: "0" });

            expect(moveNodeTo).toHaveBeenCalledWith("x", { parentId: null, index: 2 });
        });

        it("moves the node into a parent row", () => {
            const { presenter, moveNodeTo } = setup();
            const tree = [nodeRow("a", "0"), nodeRow("b", "a"), nodeRow("x", "a")];

            presenter.drop(tree, { dragSourceId: "x", dropTargetId: "a" });

            expect(moveNodeTo).toHaveBeenCalledWith("x", { parentId: "a", index: 1 });
        });

        it("throws TreeDropRejected when the editor does not apply the move", () => {
            const { presenter, moveNodeTo } = setup();
            moveNodeTo.mockReturnValue(false);

            expect(() =>
                presenter.drop(createDroppedTree(), { dragSourceId: "x", dropTargetId: "0" })
            ).toThrow(TreeDropRejected);
            expect(moveNodeTo).toHaveBeenCalledTimes(1);
        });
    });

    describe("canDrag and canDrop", () => {
        it("drags hand-made rows only while moves are on", () => {
            const { presenter, state } = setup();
            const generated = generatedRow("news", "one", "news");

            expect(presenter.canDrag(nodeRow("about", "0"))).toBe(true);
            expect(presenter.canDrag(generated)).toBe(false);
            change(state, { saving: true });
            expect(presenter.canDrag(nodeRow("about", "0"))).toBe(false);
        });

        it("drops onto the root and a hand-made row, never into a list node", () => {
            const { presenter } = setup();

            expect(
                presenter.canDrop({
                    dragSourceId: "contact",
                    dropTargetId: "0",
                    dropTargetKind: null
                })
            ).toBe(true);
            expect(
                presenter.canDrop({
                    dragSourceId: "contact",
                    dropTargetId: "about",
                    dropTargetKind: "node"
                })
            ).toBe(true);
            expect(
                presenter.canDrop({
                    dragSourceId: "contact",
                    dropTargetId: "news",
                    dropTargetKind: "node"
                })
            ).toBe(false);
        });
    });

    describe("changeOpen", () => {
        it("keeps the open state of rows the search hides, before the shown open rows", () => {
            const { presenter, setExpandedIds } = setup({
                expandedIds: ["legacy", "about"],
                search: "company",
                filterIds: ["about", "company"]
            });

            presenter.changeOpen(["about", "company"]);

            expect(setExpandedIds).toHaveBeenCalledWith(["legacy", "about", "company"]);
        });
    });

    describe("selectRow", () => {
        it("selects a hand-made row and nothing for other rows", () => {
            const { presenter, select } = setup();

            expect(presenter.selectRow({ kind: "generated", nodeId: "news" })).toBe(false);
            expect(presenter.selectRow({ kind: "previewInfo", nodeId: "news" })).toBe(false);
            expect(select).not.toHaveBeenCalled();
            expect(presenter.selectRow({ kind: "node", nodeId: "news" })).toBe(true);
            expect(select).toHaveBeenCalledWith("news");
        });
    });

    describe("vm", () => {
        it("follows the tree: rows, nodes by id and the count", () => {
            const { presenter, state } = setup();
            const values: string[] = [];
            const stop = autorun(() => {
                const { vm } = presenter;
                const ids = vm.rows.map(row => row.id).join(",");
                values.push(`${ids}|${vm.nodesById.has("extra")}|${vm.countText}`);
            });

            change(state, { tree: [...state.tree, node("extra", "Extra")] });
            stop();

            expect(values).toEqual([
                "about,company,plc,news,legacy,old,contact|false|7 nodes",
                "about,company,plc,news,legacy,old,contact,extra|true|8 nodes"
            ]);
        });

        it("shows only the rows the search keeps", () => {
            const { presenter, state } = setup();
            const values: string[][] = [];
            const stop = reaction(
                () => presenter.vm.rows.map(row => row.id),
                ids => values.push(ids)
            );

            change(state, { search: "company", filterIds: ["about", "company"] });
            stop();

            expect(values).toEqual([["about", "company"]]);
        });

        it("keeps the locked ids array while the leaves stay the same", () => {
            const { presenter, state } = setup();
            const values: string[][] = [];
            const stop = reaction(
                () => presenter.vm.lockedIds,
                ids => values.push(ids)
            );
            const first = presenter.vm.lockedIds;

            change(state, { saving: true, title: "Renamed" });
            change(state, { tree: state.tree.filter(item => item.id !== "about") });
            stop();

            expect(first).toEqual(["plc", "old", "contact"]);
            expect(values).toEqual([["old", "contact"]]);
        });

        it("locks list nodes only without canEdit", () => {
            const { presenter, state } = setup();
            const values: string[][] = [];
            const stop = autorun(() => {
                values.push(presenter.vm.lockedIds);
            });

            change(state, { canEdit: false });
            stop();

            expect(values).toEqual([
                ["plc", "old", "contact"],
                ["plc", "news", "old", "contact"]
            ]);
        });

        it("lists expanded list nodes whose preview read runs as loading", () => {
            const { presenter, state } = setup({ expandedIds: ["news"] });
            const values: string[][] = [];
            const stop = autorun(() => {
                values.push(presenter.vm.loadingIds);
            });

            change(state, { generated: { ...emptyGenerated(), loadingIds: ["news"] } });
            change(state, {
                generated: { ...emptyGenerated(), readAt: { news: "2026-12-04T10:00:00.000Z" } }
            });
            stop();

            expect(values).toEqual([[], ["news"], []]);
        });

        it("turns moves off while read-only, saving or with a move disabled reason", () => {
            const { presenter, state } = setup();
            const values: boolean[] = [];
            const stop = autorun(() => {
                values.push(presenter.canDrag(nodeRow("about", "0")));
            });

            change(state, { saving: true });
            change(state, { saving: false });
            change(state, { readOnly: true });
            change(state, { readOnly: false });
            change(state, { moveDisabledReason: "Clear the search to move nodes." });
            stop();

            expect(values).toEqual([true, false, true, false, true, false]);
        });

        it("says which body shows: empty, no search match, empty filter or the tree", () => {
            const { presenter, state } = setup({ tree: [] });
            const values: string[] = [];
            const stop = autorun(() => {
                const { vm } = presenter;
                values.push(`${vm.body}|${vm.notFoundText}`);
            });

            change(state, { tree: createTree() });
            change(state, { search: " nothing ", filterIds: [] });
            change(state, {
                search: "",
                filterIds: null,
                reviewActive: true,
                copyFilter: "flagged",
                copyFilterResult: { ids: [], matchIds: [], mutedIds: [], ancestorIds: [] }
            });
            change(state, { copyFilter: "syncChanged" });
            change(state, {
                copyFilterResult: {
                    ids: ["about"],
                    matchIds: ["about"],
                    mutedIds: [],
                    ancestorIds: []
                }
            });
            stop();

            expect(values).toEqual([
                "empty|null",
                "tree|null",
                'notFound|No nodes match "nothing".',
                "notFound|No flagged nodes.",
                "notFound|No nodes changed by sync.",
                "tree|null"
            ]);
        });

        it("shows the tree for a search of a target's title", () => {
            const page = node("page", "", [], { type: "external", targetTitle: "Pricing" });
            const { presenter } = setup({ tree: [page], search: "pricing", filterIds: ["page"] });

            expect(presenter.vm.body).toBe("tree");
        });

        it("names the focus target after the menu title", () => {
            const { presenter, state } = setup();
            const values: string[] = [];
            const stop = autorun(() => {
                values.push(presenter.vm.label);
            });

            change(state, { title: "Footer" });
            stop();

            expect(values).toEqual(["Main menu nodes", "Footer nodes"]);
        });
    });

    describe("row", () => {
        it("counts the descendants of a collapsed node and the last generated rows of a closed list node", () => {
            const { presenter, state } = setup({ expandedIds: ["about", "news"] });
            const about = state.tree[0];
            const news = state.tree[1];
            const values: string[] = [];
            const stop = reaction(
                () => {
                    const aboutTags = presenter.row(about).tags.map(tag => tag.text);
                    const newsTags = presenter.row(news).tags.map(tag => tag.text);
                    return `${aboutTags.join(",")}|${newsTags.join(",")}`;
                },
                value => values.push(value),
                { fireImmediately: true }
            );

            change(state, { generated: { ...emptyGenerated(), lastCounts: { news: 7 } } });
            change(state, { expandedIds: [] });
            stop();

            expect(values).toEqual(["|", "2|7 generated"]);
        });

        it("words the hidden text of an unknown type only", () => {
            const { presenter, state } = setup();

            expect(presenter.row(state.tree[2]).hiddenText).toBe(
                "Hidden on the website with its 1 child node."
            );
            expect(presenter.row(node("gone", "Gone", [], { type: "x" })).hiddenText).toBe(
                "Hidden on the website."
            );
            expect(
                presenter.row(node("many", "Many", [node("a", "A"), node("b", "B")], { type: "x" }))
                    .hiddenText
            ).toBe("Hidden on the website with its 2 child nodes.");
            expect(presenter.row(state.tree[0]).hiddenText).toBeNull();
        });
    });
});
