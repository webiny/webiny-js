import React from "react";
import { useMemo } from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Card } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { ProgressBar } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Tree } from "@webiny/admin-ui";
import type { DropOptions } from "@webiny/admin-ui";
import type { NodeDto } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { EditorTreeRows } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { createNodeKinds } from "../editorNodeKinds.js";
import { searchNodes } from "../searchNodes.js";
import { listPreviewStates } from "../GeneratedRows/listPreviewStates.js";
import { CopySelectionBar } from "./CopySelectionBar.js";
import { CopyTreeFilterBar } from "./CopyTreeFilterBar.js";
import { DeletedInCopySection } from "./DeletedInCopySection.js";
import { NodeTreeFocusArea } from "./NodeTreeFocusArea.js";
import { NodeTreeRow } from "./NodeTreeRow.js";
import { canDropOnRow } from "./treeDrop.js";
import { handleTreeDrop } from "./treeDrop.js";
import { TREE_ROOT_ID } from "./treeDrop.js";

const MUTED = "text-neutral-strong";
const SEARCH_PLACEHOLDER = "Search titles, targets, URLs";
const ADD_NODE_TEXT = "Add node";
const EMPTY_TITLE = "No nodes yet";
const EMPTY_DESCRIPTION = "Add the first node of this menu.";
const PREVIEW_NOTE = "Preview rows show what a list returns now. They can't be dragged or edited.";
const LIST_NODES_LABEL = "List nodes";
const EMPTY_FLAGGED_TEXT = "No flagged nodes.";
const EMPTY_SYNC_CHANGED_TEXT = "No nodes changed by sync.";
const noSearchMatchText = (query: string): string => `No nodes match "${query}".`;

type Row = NodeDto<EditorTreeRowData>;

export interface NodeTreePanelProps {
    presenter: MenuEditorPresenter.Interface;
}

const listUsageText = (count: number, max: number): string => `${count} of ${max} in this menu`;

/** "<hand-made count> nodes". */
const countText = (nodes: number): string => `${nodes} nodes`;

/** A preview read's time as `HH:mm` in the browser's time zone. */
const formatReadTime = (iso: string): string =>
    new Date(iso).toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    });

/**
 * Rows without rows under them: admin-ui `Tree` shows no collapse trigger on a locked row, so a
 * leaf has no chevron (a row stays `droppable`, so a node still drops into it). A list node keeps
 * its trigger while previews are on: expanding it loads its preview.
 */
const leafIds = (rows: Row[], keepIds: ReadonlySet<string>): string[] => {
    const parentIds = new Set(rows.map(row => row.parentId));
    return rows.filter(row => !parentIds.has(row.id) && !keepIds.has(row.id)).map(row => row.id);
};

const indexNodes = (tree: EditorNode[]): Map<string, EditorNode> => {
    const result = new Map<string, EditorNode>();
    const walk = (nodes: EditorNode[]): void => {
        for (const node of nodes) {
            result.set(node.id, node);
            walk(node.children);
        }
    };
    walk(tree);
    return result;
};

/**
 * The content of the editor's left panel: header, validation
 * issues without a node, and the node tree with drag and drop.
 */
export const NodeTreePanel = createReactiveComponent(({ presenter }: NodeTreePanelProps) => {
    const focusRef = useRef<HTMLDivElement>(null);
    const { vm, generated, copyEditor } = presenter;
    const kinds = createNodeKinds(vm.nodeTypes);
    const previewStates = listPreviewStates(generated.vm, formatReadTime);
    const rows = EditorTreeRows.from({
        tree: vm.tree,
        kinds,
        selectedId: vm.selectedId,
        generated: generated.vm.rows,
        expandedIds: new Set(vm.expandedIds),
        previewStates,
        previewsEnabled: vm.canEdit,
        filterIds: vm.filterIds ? new Set(vm.filterIds) : null
    });
    const nodesById = indexNodes(vm.tree);
    const listIds = new Set<string>();
    if (vm.canEdit) {
        for (const node of nodesById.values()) {
            if (kinds.expands(node.type)) {
                listIds.add(node.id);
            }
        }
    }
    const leafKey = leafIds(rows, listIds).join("\n");
    // A stable array while the leaves stay the same: a new one starts the `Tree` over.
    const lockedIds = useMemo(() => (leafKey ? leafKey.split("\n") : []), [leafKey]);
    // An expanded list node whose preview read runs: the `Tree` shows a spinner on its arrow.
    const loadingKey = vm.expandedIds
        .filter(id => vm.canEdit && Object.hasOwn(previewStates, id))
        .filter(id => previewStates[id].status === "loading")
        .join("\n");
    const loadingIds = useMemo(() => (loadingKey ? loadingKey.split("\n") : []), [loadingKey]);
    const canMove = !vm.readOnly && !vm.saving && vm.moveDisabledReason === null;

    const canDrag = (row: Row): boolean => canMove && row.data?.kind === "node";

    const canDrop = (_: Row[], options: DropOptions<EditorTreeRowData>): boolean =>
        canDropOnRow(vm.tree, kinds, {
            dragSourceId: options.dragSourceId,
            dropTargetId: options.dropTargetId,
            dropTargetKind: options.dropTarget?.data?.kind ?? null
        });

    const onDrop = (newTree: Row[], options: DropOptions<EditorTreeRowData>): void => {
        handleTreeDrop(
            newTree,
            { dragSourceId: options.dragSourceId ?? "", dropTargetId: options.dropTargetId },
            presenter
        );
    };

    // Rows the `Tree` does not show (filtered out) keep their open state.
    const onChangeOpen = (openRows: Row[]): void => {
        const shownIds = new Set(rows.map(row => row.id));
        const hiddenOpenIds = vm.expandedIds.filter(id => !shownIds.has(id));
        presenter.setExpandedIds([...hiddenOpenIds, ...openRows.map(row => row.id)]);
    };

    const addNodeButton = vm.readOnly ? null : (
        <Button
            variant={"secondary"}
            size={"sm"}
            icon={<AddIcon />}
            text={ADD_NODE_TEXT}
            disabled={vm.saving}
            onClick={() => presenter.openAddNode(null)}
        />
    );

    const hasActions = addNodeButton !== null;
    // Only the filter's own empty result; a search that empties it shows like any search.
    const filtered = copyEditor.vm.reviewActive ? copyEditor.filter() : null;
    const filterEmpty = filtered !== null && filtered.ids.length === 0;
    const filterEmptyText =
        copyEditor.vm.filter === "flagged" ? EMPTY_FLAGGED_TEXT : EMPTY_SYNC_CHANGED_TEXT;

    // The search alone matches nothing; a copy filter that hides its matches says its own text.
    const searchMatches = searchNodes(
        vm.tree,
        vm.search,
        type => vm.nodeTypes.find(item => item.type === type)?.label ?? type,
        null
    );
    const searchEmpty = searchMatches !== null && searchMatches.length === 0;

    let treeBody: React.ReactNode;
    if (vm.tree.length === 0) {
        treeBody = (
            <EmptyState
                size={"sm"}
                title={EMPTY_TITLE}
                description={EMPTY_DESCRIPTION}
                actions={addNodeButton}
            />
        );
    } else if (searchEmpty) {
        const query = vm.search.trim();
        treeBody = (
            <Text size={"sm"} className={MUTED}>
                {noSearchMatchText(query)}
            </Text>
        );
    } else if (filterEmpty) {
        treeBody = (
            <Text size={"sm"} className={MUTED}>
                {filterEmptyText}
            </Text>
        );
    } else {
        treeBody = (
            <NodeTreeFocusArea ref={focusRef} presenter={presenter}>
                <Tree<EditorTreeRowData>
                    nodes={rows}
                    rootId={TREE_ROOT_ID}
                    sort={false}
                    autoExpandOnDragOver={false}
                    insertDroppableFirst={false}
                    defaultOpenNodeIds={vm.expandedIds}
                    defaultLockedOpenNodeIds={lockedIds}
                    loadingNodeIds={loadingIds}
                    canDrag={canDrag}
                    canDrop={canDrop}
                    onDrop={onDrop}
                    onChangeOpen={onChangeOpen}
                    onNodeClick={row => {
                        if (row.kind !== "node") {
                            return;
                        }
                        presenter.select(row.nodeId);
                        focusRef.current?.focus();
                    }}
                    placeholderRender={(_, { depth }) => <Tree.Item.Placeholder depth={depth} />}
                    renderer={row => (
                        <NodeTreeRow
                            presenter={presenter}
                            row={row}
                            node={nodesById.get(row.id) ?? null}
                        />
                    )}
                />
            </NodeTreeFocusArea>
        );
    }

    return (
        <Card
            title={
                <Heading level={4} as={"h2"}>
                    {"Nodes"}
                </Heading>
            }
            description={countText(EditorTree.countNodes(vm.tree))}
            elevation={"none"}
        >
            <Grid gap={"small"}>
                <Grid.Column span={hasActions ? 7 : 12} align={"middle"}>
                    <Input
                        value={vm.search}
                        placeholder={SEARCH_PLACEHOLDER}
                        aria-label={SEARCH_PLACEHOLDER}
                        variant={"ghost"}
                        size={"md"}
                        startIcon={<Icon icon={<SearchIcon />} label={"Search"} />}
                        onChange={(value: string) => presenter.setSearch(value)}
                    />
                </Grid.Column>
                {hasActions ? (
                    <Grid.Column span={5} align={"middle"}>
                        {addNodeButton}
                    </Grid.Column>
                ) : null}
            </Grid>
            <CopyTreeFilterBar presenter={copyEditor} />
            <CopySelectionBar presenter={copyEditor} />
            {vm.moveDisabledReason ? (
                <Text size={"sm"} className={MUTED}>
                    {vm.moveDisabledReason}
                </Text>
            ) : null}
            <Separator margin={"lg"} />
            {vm.generalIssues.length > 0 ? (
                <Alert type={"danger"}>
                    {vm.generalIssues.map((issue, index) => (
                        <div key={`${index}-${issue}`}>{issue}</div>
                    ))}
                </Alert>
            ) : null}
            <div className={"flex flex-col gap-md"}>
                {treeBody}
                <DeletedInCopySection presenter={copyEditor} />
            </div>
            {vm.listNodeCount > 0 ? (
                <div className={"flex flex-col gap-sm"}>
                    <Alert type={"info"} variant={"subtle"} size={"sm"}>
                        {PREVIEW_NOTE}
                    </Alert>
                    <Text size={"sm"}>{LIST_NODES_LABEL}</Text>
                    <ProgressBar
                        value={vm.listNodeCount}
                        max={MAX_LIST_NODES}
                        getValueLabel={listUsageText}
                        valuePosition={"end"}
                    />
                </div>
            ) : null}
        </Card>
    );
});
