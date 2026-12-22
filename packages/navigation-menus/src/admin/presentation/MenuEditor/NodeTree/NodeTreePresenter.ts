import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { computedStruct } from "mobx";
import type { NodeDto } from "@webiny/admin-ui";
import type { ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import { EditorTreeRows } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { ListPreviewState } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MoveDirection } from "~/admin/presentation/MenuEditor/abstractions.js";
import { EditorNodeKindResolver } from "~/admin/presentation/MenuEditor/EditorNodeKindResolver.js";
import { ListPreviewStates } from "~/admin/presentation/MenuEditor/GeneratedRows/ListPreviewStates.js";
import { RowFlags } from "~/admin/presentation/MenuEditor/RowFlags.js";
import { NodeSearch } from "~/admin/presentation/MenuEditor/NodeSearch.js";
import type { NodeTreePresenter as Abstraction } from "./abstractions.js";
import type { NodeTreeBody } from "./abstractions.js";
import type { TreeDropInput } from "./abstractions.js";
import type { TreeDropTarget } from "./abstractions.js";
import type { TreeKeyInput } from "./abstractions.js";
import { TreeDrop } from "./TreeDrop.js";
import { TreeDropRejected } from "./TreeDropRejected.js";

type Row = NodeDto<EditorTreeRowData>;

/** The editor's node tree: its rows, drag and drop, open state and keys, read from the editor. */
export class NodeTreePresenter implements Abstraction.Interface {
    private static readonly EMPTY_FLAGGED_TEXT = "No flagged nodes.";
    private static readonly EMPTY_SYNC_CHANGED_TEXT = "No nodes changed by sync.";
    /** Alt+arrow to the move it runs: ← outdent, → indent, ↑ / ↓ reorder. */
    private static readonly ALT_MOVES: Record<string, MoveDirection> = {
        ArrowLeft: "outdent",
        ArrowRight: "indent",
        ArrowUp: "up",
        ArrowDown: "down"
    };

    constructor(private readonly editor: MenuEditorPresenter.Interface) {
        makeAutoObservable<
            NodeTreePresenter,
            | "editor"
            | "kinds"
            | "previewStates"
            | "rows"
            | "nodesById"
            | "lockedIds"
            | "loadingIds"
            | "canMove"
            | "body"
            | "notFoundText"
        >(this, {
            editor: false,
            vm: computed,
            kinds: computed,
            previewStates: computed,
            rows: computed,
            nodesById: computed,
            lockedIds: computedStruct,
            loadingIds: computedStruct,
            canMove: computed,
            body: computed,
            notFoundText: computed
        });
    }

    get vm(): Abstraction.ViewModel {
        const { vm } = this.editor;
        const count = EditorTree.countNodes(vm.tree);
        return {
            rows: this.rows,
            nodesById: this.nodesById,
            lockedIds: this.lockedIds,
            loadingIds: this.loadingIds,
            canMove: this.canMove,
            countText: `${count} nodes`,
            body: this.body,
            notFoundText: this.notFoundText,
            label: `${vm.title} nodes`
        };
    }

    row(node: EditorNode): Abstraction.RowViewModel {
        const { vm, generated, build, copyEditor } = this.editor;
        const nodeType = vm.nodeTypes.find(item => item.type === node.type) ?? null;
        const expanded = vm.expandedIds.includes(node.id);
        const { lastCounts } = generated.vm;
        let collapsedGenerated: number | null = null;
        if (nodeType?.expands && !expanded && Object.hasOwn(lastCounts, node.id)) {
            collapsedGenerated = lastCounts[node.id];
        }
        let queryError: ListNodeQueryError | null = null;
        if (Object.hasOwn(generated.vm.queryErrors, node.id)) {
            queryError = generated.vm.queryErrors[node.id];
        }
        // An unknown type names its descendants in its text, not in a count.
        let collapsedDescendants: number | null = null;
        if (nodeType !== null && !expanded && node.children.length > 0) {
            collapsedDescendants = EditorTree.countDescendants(node);
        }
        let issues: MenuNodeIssue[] = [];
        if (Object.hasOwn(build.vm.nodeIssues, node.id)) {
            issues = build.vm.nodeIssues[node.id];
        }
        const tags = RowFlags.of({
            node,
            known: nodeType !== null,
            expands: nodeType?.expands ?? false,
            issues,
            queryError,
            hasValidationIssues: this.editor.hasFixErrors(node.id),
            incomplete: this.editor.isIncomplete(node.id),
            collapsedDescendants,
            collapsedGenerated,
            previewLoaded: expanded && this.previewStates[node.id]?.status === "loaded",
            isCopy: vm.isCopy,
            dismissible: copyEditor.vm.editable
        });
        let hiddenText: string | null = null;
        if (nodeType === null) {
            const descendants = EditorTree.countDescendants(node);
            hiddenText = NodeTreePresenter.hiddenText(descendants);
        }
        return { tags, hiddenText };
    }

    canDrag(row: Row): boolean {
        return this.canMove && row.data?.kind === "node";
    }

    canDrop(target: TreeDropTarget): boolean {
        return TreeDrop.allowed(this.editor.vm.tree, this.kinds, target);
    }

    drop(newTree: Row[], input: TreeDropInput): void {
        const { dragSourceId, dropTargetId } = input;
        const parentId = TreeDrop.parentId(dropTargetId);
        const index = TreeDrop.index(newTree, dragSourceId, dropTargetId);
        if (!this.editor.moveNodeTo(dragSourceId, { parentId, index })) {
            throw new TreeDropRejected();
        }
    }

    changeOpen(openIds: string[]): void {
        const shownIdsList = this.rows.map(row => row.id);
        const shownIds = new Set(shownIdsList);
        const hiddenOpenIds = this.editor.vm.expandedIds.filter(id => !shownIds.has(id));
        this.editor.setExpandedIds([...hiddenOpenIds, ...openIds]);
    }

    selectRow(row: EditorTreeRowData): boolean {
        if (row.kind !== "node") {
            return false;
        }
        this.editor.select(row.nodeId);
        return true;
    }

    handleTreeKey(input: TreeKeyInput): boolean {
        const editor = this.editor;
        const { vm } = editor;
        const altMove = input.altKey && Object.hasOwn(NodeTreePresenter.ALT_MOVES, input.key);
        const blocked =
            vm.dialog !== null || editor.build.vm.detailsOpen || editor.revisions.vm.open;
        if (altMove) {
            if (!blocked) {
                editor.moveSelected(NodeTreePresenter.ALT_MOVES[input.key]);
            }
            return true;
        }
        if (blocked) {
            return false;
        }
        const selectedId = vm.selectedId;
        if (input.key === "ArrowUp") {
            return editor.selectSibling("previous");
        }
        if (input.key === "ArrowDown") {
            return editor.selectSibling("next");
        }
        if (input.key === "ArrowLeft") {
            if (selectedId === null || !vm.expandedIds.includes(selectedId)) {
                return false;
            }
            const remaining = vm.expandedIds.filter(id => id !== selectedId);
            editor.setExpandedIds(remaining);
            return true;
        }
        if (input.key === "ArrowRight") {
            if (
                selectedId === null ||
                vm.expandedIds.includes(selectedId) ||
                !this.hasChildRows(selectedId)
            ) {
                return false;
            }
            editor.setExpandedIds([...vm.expandedIds, selectedId]);
            return true;
        }
        return false;
    }

    /** A row that can open: it has children, or it is a list node and previews are on (`canEdit`). */
    private hasChildRows(id: string): boolean {
        const node = EditorTree.findNode(this.editor.vm.tree, id);
        if (!node) {
            return false;
        }
        return (
            node.children.length > 0 || (this.editor.vm.canEdit && this.kinds.expands(node.type))
        );
    }

    private get kinds(): NodeKindResolver {
        return EditorNodeKindResolver.of(this.editor.vm.nodeTypes);
    }

    private get previewStates(): Record<string, ListPreviewState> {
        return ListPreviewStates.of(this.editor.generated.vm, NodeTreePresenter.formatReadTime);
    }

    private get rows(): Row[] {
        const { vm, generated } = this.editor;
        const expandedIds = new Set(vm.expandedIds);
        const filterIds = vm.filterIds ? new Set(vm.filterIds) : null;
        return EditorTreeRows.from({
            tree: vm.tree,
            kinds: this.kinds,
            nodeLabel: node => this.editor.nodeLabel(node),
            selectedId: vm.selectedId,
            generated: generated.vm.rows,
            expandedIds,
            previewStates: this.previewStates,
            previewsEnabled: vm.canEdit,
            filterIds
        });
    }

    private get nodesById(): ReadonlyMap<string, EditorNode> {
        const result = new Map<string, EditorNode>();
        const walk = (nodes: EditorNode[]): void => {
            for (const node of nodes) {
                result.set(node.id, node);
                walk(node.children);
            }
        };
        walk(this.editor.vm.tree);
        return result;
    }

    private get lockedIds(): string[] {
        const rows = this.rows;
        const listIds = new Set<string>();
        if (this.editor.vm.canEdit) {
            for (const node of this.nodesById.values()) {
                if (this.kinds.expands(node.type)) {
                    listIds.add(node.id);
                }
            }
        }
        const parentIdsList = rows.map(row => row.parentId);
        const parentIds = new Set(parentIdsList);
        return rows
            .filter(row => !parentIds.has(row.id) && !listIds.has(row.id))
            .map(row => row.id);
    }

    private get loadingIds(): string[] {
        const { vm } = this.editor;
        const states = this.previewStates;
        return vm.expandedIds
            .filter(id => vm.canEdit && Object.hasOwn(states, id))
            .filter(id => states[id].status === "loading");
    }

    private get canMove(): boolean {
        const { vm } = this.editor;
        return !vm.readOnly && !vm.saving && vm.moveDisabledReason === null;
    }

    private get body(): NodeTreeBody {
        if (this.editor.vm.tree.length === 0) {
            return "empty";
        }
        return this.notFoundText === null ? "tree" : "notFound";
    }

    /**
     * The search alone matches nothing; a copy filter that hides its matches says its own text.
     * Only the filter's own empty result counts: a search that empties it shows like any search.
     */
    private get notFoundText(): string | null {
        const { vm, copyEditor } = this.editor;
        if (vm.tree.length === 0) {
            return null;
        }
        const searchMatches = NodeSearch.ids(
            vm.tree,
            vm.search,
            node => this.editor.nodeLabel(node),
            type => vm.nodeTypes.find(item => item.type === type)?.label ?? type,
            null
        );
        if (searchMatches !== null && searchMatches.length === 0) {
            const query = vm.search.trim();
            return `No nodes match "${query}".`;
        }
        const filtered = copyEditor.vm.reviewActive ? copyEditor.filter() : null;
        if (filtered === null || filtered.ids.length > 0) {
            return null;
        }
        if (copyEditor.vm.filter === "flagged") {
            return NodeTreePresenter.EMPTY_FLAGGED_TEXT;
        }
        return NodeTreePresenter.EMPTY_SYNC_CHANGED_TEXT;
    }

    /** A preview read's time as `HH:mm` in the browser's time zone. */
    private static formatReadTime(iso: string): string {
        return new Date(iso).toLocaleTimeString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        });
    }

    /** The text of an unknown type node, naming all its descendants. */
    private static hiddenText(descendants: number): string {
        if (descendants === 0) {
            return "Hidden on the website.";
        }
        if (descendants === 1) {
            return "Hidden on the website with its 1 child node.";
        }
        return `Hidden on the website with its ${descendants} child nodes.`;
    }
}
