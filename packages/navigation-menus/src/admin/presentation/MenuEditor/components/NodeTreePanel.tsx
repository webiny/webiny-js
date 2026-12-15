import React from "react";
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
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { ListUsageText } from "~/admin/presentation/MenuEditor/NodeTree/ListUsageText.js";
import { TreeDrop } from "~/admin/presentation/MenuEditor/NodeTree/TreeDrop.js";
import { CopySelectionBar } from "./CopySelectionBar.js";
import { CopyTreeFilterBar } from "./CopyTreeFilterBar.js";
import { DeletedInCopySection } from "./DeletedInCopySection.js";
import { NodeTreeFocusArea } from "./NodeTreeFocusArea.js";
import { NodeTreeRow } from "./NodeTreeRow.js";

const MUTED = "text-neutral-strong";
const SEARCH_PLACEHOLDER = "Search titles, targets, URLs";
const ADD_NODE_TEXT = "Add node";
const EMPTY_TITLE = "No nodes yet";
const EMPTY_DESCRIPTION = "Add the first node of this menu.";
const PREVIEW_NOTE = "Preview rows show what a list returns now. They can't be dragged or edited.";
const LIST_NODES_LABEL = "List nodes";

type Row = NodeDto<EditorTreeRowData>;

export interface NodeTreePanelProps {
    presenter: MenuEditorPresenter.Interface;
}

/**
 * The content of the editor's left panel: header, validation
 * issues without a node, and the node tree with drag and drop.
 */
export const NodeTreePanel = createReactiveComponent(({ presenter }: NodeTreePanelProps) => {
    const focusRef = useRef<HTMLDivElement>(null);
    const { vm, copyEditor, nodeTree } = presenter;
    const treeVm = nodeTree.vm;

    const canDrop = (_: Row[], options: DropOptions<EditorTreeRowData>): boolean =>
        nodeTree.canDrop({
            dragSourceId: options.dragSourceId,
            dropTargetId: options.dropTargetId,
            dropTargetKind: options.dropTarget?.data?.kind ?? null
        });

    const onDrop = (newTree: Row[], options: DropOptions<EditorTreeRowData>): void => {
        nodeTree.drop(newTree, {
            dragSourceId: options.dragSourceId ?? "",
            dropTargetId: options.dropTargetId
        });
    };

    const onChangeOpen = (openRows: Row[]): void => {
        const openIds = openRows.map(row => row.id);
        nodeTree.changeOpen(openIds);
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

    let treeBody: React.ReactNode;
    if (treeVm.body === "empty") {
        treeBody = (
            <EmptyState
                size={"sm"}
                title={EMPTY_TITLE}
                description={EMPTY_DESCRIPTION}
                actions={addNodeButton}
            />
        );
    } else if (treeVm.body === "notFound") {
        treeBody = (
            <Text size={"sm"} className={MUTED}>
                {treeVm.notFoundText}
            </Text>
        );
    } else {
        treeBody = (
            <NodeTreeFocusArea ref={focusRef} presenter={nodeTree}>
                <Tree<EditorTreeRowData>
                    nodes={treeVm.rows}
                    rootId={TreeDrop.ROOT_ID}
                    sort={false}
                    autoExpandOnDragOver={false}
                    insertDroppableFirst={false}
                    defaultOpenNodeIds={vm.expandedIds}
                    defaultLockedOpenNodeIds={treeVm.lockedIds}
                    loadingNodeIds={treeVm.loadingIds}
                    canDrag={row => nodeTree.canDrag(row)}
                    canDrop={canDrop}
                    onDrop={onDrop}
                    onChangeOpen={onChangeOpen}
                    onNodeClick={row => {
                        if (nodeTree.selectRow(row)) {
                            focusRef.current?.focus();
                        }
                    }}
                    placeholderRender={(_, { depth }) => <Tree.Item.Placeholder depth={depth} />}
                    renderer={row => (
                        <NodeTreeRow
                            presenter={presenter}
                            row={row}
                            node={treeVm.nodesById.get(row.id) ?? null}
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
            description={treeVm.countText}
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
                        getValueLabel={ListUsageText.of}
                        valuePosition={"end"}
                    />
                </div>
            ) : null}
        </Card>
    );
});
