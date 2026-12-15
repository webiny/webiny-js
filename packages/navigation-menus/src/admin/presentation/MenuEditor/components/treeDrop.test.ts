import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import type { NodeDto } from "@webiny/admin-ui";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { canDropOnRow } from "./treeDrop.js";
import { dropIndex } from "./treeDrop.js";
import { handleTreeDrop } from "./treeDrop.js";
import { TreeDropRejected } from "./treeDrop.js";

type Row = NodeDto<EditorTreeRowData>;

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
    data: { kind: "generated", nodeId: listId, generatedKey: key }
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

const createPresenter = (applied: boolean): MenuEditorPresenter.Interface =>
    ({ moveNodeTo: vi.fn(() => applied) }) as unknown as MenuEditorPresenter.Interface;

describe("dropIndex", () => {
    it("counts only hand-made siblings before the dropped node", () => {
        expect(dropIndex(createDroppedTree(), "x", "0")).toBe(2);
    });

    it("does not count the dragged node or rows of other parents", () => {
        const tree = [nodeRow("x", "a"), nodeRow("a", "0"), nodeRow("b", "a")];
        expect(dropIndex(tree, "x", "a")).toBe(0);
        expect(dropIndex([nodeRow("a", "0"), nodeRow("b", "a"), nodeRow("x", "a")], "x", "a")).toBe(
            1
        );
    });

    it("does not count generated children of the parent", () => {
        const tree = [
            nodeRow("a", "0"),
            generatedRow("a", "one", "a"),
            showAllRow("a", "a"),
            nodeRow("x", "a")
        ];
        expect(dropIndex(tree, "x", "a")).toBe(0);
    });
});

describe("handleTreeDrop", () => {
    it("moves the node to the translated top level position", () => {
        const presenter = createPresenter(true);

        handleTreeDrop(createDroppedTree(), { dragSourceId: "x", dropTargetId: "0" }, presenter);

        expect(presenter.moveNodeTo).toHaveBeenCalledWith("x", { parentId: null, index: 2 });
    });

    it("moves the node into a parent row", () => {
        const presenter = createPresenter(true);
        const tree = [nodeRow("a", "0"), nodeRow("b", "a"), nodeRow("x", "a")];

        handleTreeDrop(tree, { dragSourceId: "x", dropTargetId: "a" }, presenter);

        expect(presenter.moveNodeTo).toHaveBeenCalledWith("x", { parentId: "a", index: 1 });
    });

    it("throws TreeDropRejected when the presenter does not apply the move", () => {
        const presenter = createPresenter(false);

        expect(() =>
            handleTreeDrop(createDroppedTree(), { dragSourceId: "x", dropTargetId: "0" }, presenter)
        ).toThrow(TreeDropRejected);
        expect(presenter.moveNodeTo).toHaveBeenCalledTimes(1);
    });
});

const editorNode = (id: string, type: string, children: EditorNode[] = []): EditorNode => ({
    id,
    type,
    title: id,
    data: {},
    extensions: {},
    children
});

/** a(b), news (a list), x */
const createEditorTree = (): EditorNode[] => [
    editorNode("a", "group", [editorNode("b", "group")]),
    editorNode("news", "testList"),
    editorNode("x", "group")
];

const KINDS: NodeKindResolver = {
    isKnown: type => type === "group" || type === "testList",
    expands: type => type === "testList"
};

describe("canDropOnRow", () => {
    it("allows a drop on the tree root (the top level)", () => {
        expect(
            canDropOnRow(createEditorTree(), KINDS, {
                dragSourceId: "b",
                dropTargetId: "0",
                dropTargetKind: null
            })
        ).toBe(true);
    });

    it("allows a drop into a hand-made row that holds children", () => {
        expect(
            canDropOnRow(createEditorTree(), KINDS, {
                dragSourceId: "x",
                dropTargetId: "a",
                dropTargetKind: "node"
            })
        ).toBe(true);
    });

    it("refuses a drop onto a generated row or a show-all row", () => {
        const tree = createEditorTree();
        expect(
            canDropOnRow(tree, KINDS, {
                dragSourceId: "x",
                dropTargetId: "gen:news:one",
                dropTargetKind: "generated"
            })
        ).toBe(false);
        expect(
            canDropOnRow(tree, KINDS, {
                dragSourceId: "x",
                dropTargetId: "all:news",
                dropTargetKind: "showAll"
            })
        ).toBe(false);
    });

    it("refuses what canMoveTo refuses: into a list node, into itself, no drag source", () => {
        const tree = createEditorTree();
        expect(
            canDropOnRow(tree, KINDS, {
                dragSourceId: "x",
                dropTargetId: "news",
                dropTargetKind: "node"
            })
        ).toBe(false);
        expect(
            canDropOnRow(tree, KINDS, {
                dragSourceId: "a",
                dropTargetId: "a",
                dropTargetKind: "node"
            })
        ).toBe(false);
        expect(
            canDropOnRow(tree, KINDS, {
                dragSourceId: undefined,
                dropTargetId: "a",
                dropTargetKind: "node"
            })
        ).toBe(false);
    });
});
