import React, { useMemo, useRef } from "react";
import { observer } from "mobx-react-lite";
import {
    Alert,
    Button,
    Card,
    EmptyState,
    Grid,
    Heading,
    Icon,
    IconButton,
    Input,
    ProgressBar,
    Separator,
    Text,
    Tree,
    type DropOptions,
    type NodeDto
} from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import { ReactComponent as VisibilityIcon } from "@webiny/icons/visibility.svg";
import { ReactComponent as VisibilityOffIcon } from "@webiny/icons/visibility_off.svg";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { toTreeNodes, type EditorTreeRowData } from "~/admin/domain/menuTree/toTreeNodes.js";
import { countNodes } from "~/admin/domain/menuTree/treeQueries.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import type { IMenuEditorPresenter } from "../abstractions.js";
import { createNodeKinds } from "../editorNodeKinds.js";
import { NodeTreeFocusArea } from "./NodeTreeFocusArea.js";
import { NodeTreeRow } from "./NodeTreeRow.js";
import { canDropOnRow, handleTreeDrop, TREE_ROOT_ID } from "./treeDrop.js";

const MUTED = "text-neutral-strong";
// Placeholders (Decisions 10, 15; brief `Main` artboard).
const SEARCH_PLACEHOLDER = "Search titles, targets, URLs";
const ADD_NODE_TEXT = "Add node";
const EMPTY_TITLE = "No nodes yet";
const EMPTY_DESCRIPTION = "Add the first node to build this menu.";
// Placeholders (Decision 16).
const GENERATED_NOTE =
    "Generated nodes can't be dragged or edited. Edit their list node to change them.";
const LIST_NODES_LABEL = "List nodes";

type Row = NodeDto<EditorTreeRowData>;

export interface NodeTreePanelProps {
    presenter: IMenuEditorPresenter;
}

const listUsageText = (count: number, max: number): string => `${count} of ${max} in this menu`;

/** "<hand-made count> nodes · <generated count> generated" (Decision 15). */
const countText = (nodes: number, generated: number): string =>
    generated > 0 ? `${nodes} nodes · ${generated} generated` : `${nodes} nodes`;

/**
 * Rows without rows under them: admin-ui `Tree` shows no collapse trigger on a locked row, so a
 * leaf has no chevron (a row stays `droppable`, so a node still drops into it).
 */
const leafIds = (rows: Row[]): string[] => {
    const parentIds = new Set(rows.map(row => row.parentId));
    return rows.filter(row => !parentIds.has(row.id)).map(row => row.id);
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
 * The content of the editor's left panel (Task 17 owns the panel itself): header, validation
 * issues without a node, and the node tree with drag and drop (Decision 10).
 */
export const NodeTreePanel = observer(({ presenter }: NodeTreePanelProps) => {
    const focusRef = useRef<HTMLDivElement>(null);
    const { vm, generated } = presenter;
    const kinds = createNodeKinds(vm.nodeTypes);
    const showGenerated = generated.vm.showGenerated;
    const rows = toTreeNodes({
        tree: vm.tree,
        kinds,
        selectedId: vm.selectedId,
        generated: generated.vm.rows,
        showGenerated,
        filterIds: vm.filterIds ? new Set(vm.filterIds) : null
    });
    const nodesById = indexNodes(vm.tree);
    const leafKey = leafIds(rows).join("\n");
    // A stable array while the leaves stay the same: a new one starts the `Tree` over.
    const lockedIds = useMemo(() => (leafKey ? leafKey.split("\n") : []), [leafKey]);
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

    const showGeneratedLabel = showGenerated ? "Hide generated nodes" : "Show generated nodes";

    const toggleGenerated =
        generated.vm.generatedCount > 0 ? (
            <IconButton
                icon={showGenerated ? <VisibilityOffIcon /> : <VisibilityIcon />}
                variant={"ghost"}
                size={"sm"}
                aria-label={showGeneratedLabel}
                onClick={() => generated.setShowGenerated(!showGenerated)}
            />
        ) : null;
    const hasActions = toggleGenerated !== null || addNodeButton !== null;

    // The `ListView.Header` layout (`Main` artboard): title, count, then search and actions.
    return (
        <Card
            title={
                <Heading level={4} as={"h2"}>
                    {"Nodes"}
                </Heading>
            }
            description={countText(countNodes(vm.tree), generated.vm.generatedCount)}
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
                        {toggleGenerated}
                        {addNodeButton}
                    </Grid.Column>
                ) : null}
            </Grid>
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
            {vm.tree.length === 0 ? (
                <EmptyState
                    size={"sm"}
                    title={EMPTY_TITLE}
                    description={EMPTY_DESCRIPTION}
                    actions={addNodeButton}
                />
            ) : (
                <NodeTreeFocusArea ref={focusRef} presenter={presenter}>
                    <Tree<EditorTreeRowData>
                        nodes={rows}
                        rootId={TREE_ROOT_ID}
                        sort={false}
                        autoExpandOnDragOver={false}
                        insertDroppableFirst={false}
                        defaultOpenNodeIds={vm.expandedIds}
                        defaultLockedOpenNodeIds={lockedIds}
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
                        placeholderRender={(_, { depth }) => (
                            <Tree.Item.Placeholder depth={depth} />
                        )}
                        renderer={row => (
                            <NodeTreeRow
                                presenter={presenter}
                                row={row}
                                node={nodesById.get(row.id) ?? null}
                            />
                        )}
                    />
                </NodeTreeFocusArea>
            )}
            {vm.listNodeCount > 0 ? (
                // Below the tree (Decision 16): the note on generated rows and the list usage.
                <div className={"flex flex-col gap-sm"}>
                    <Alert type={"info"} variant={"subtle"} size={"sm"}>
                        {GENERATED_NOTE}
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
