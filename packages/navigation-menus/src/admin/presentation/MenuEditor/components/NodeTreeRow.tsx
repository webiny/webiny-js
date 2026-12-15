import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ButtonGroup } from "@webiny/admin-ui";
import { Checkbox } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Link } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Tree } from "@webiny/admin-ui";
import type { WithDefaultNodeData } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as ErrorIcon } from "@webiny/icons/error_outline.svg";
import type { ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { listPreviewStates } from "../GeneratedRows/listPreviewStates.js";
import { PREVIEW_TAG } from "../rowFlags.js";
import { rowFlags } from "../rowFlags.js";
import { NodeActionsMenu } from "./NodeActionsMenu.js";

const ROW_ACTIONS_LABEL = "Row actions";
const MUTED = "text-neutral-strong";
const ADD_CHILD_LABEL = "Add child node";
const MARK_REVIEWED_TEXT = "Mark as reviewed";
const REFRESH_TEXT = "Refresh";

export interface NodeTreeRowProps {
    presenter: MenuEditorPresenter.Interface;
    row: WithDefaultNodeData<EditorTreeRowData>;
    /** The hand-made node of a `kind: "node"` row; null for preview, info and show-all rows. */
    node: EditorNode | null;
}

/** All descendants. */
const hiddenText = (descendants: number): string => {
    if (descendants === 0) {
        return "Hidden on the website.";
    }
    if (descendants === 1) {
        return "Hidden on the website with its 1 child node.";
    }
    return `Hidden on the website with its ${descendants} child nodes.`;
};

interface HandMadeRowProps {
    presenter: MenuEditorPresenter.Interface;
    node: EditorNode;
}

const HandMadeRow = createReactiveComponent(({ presenter, node }: HandMadeRowProps) => {
    const { vm, generated, build, copyEditor } = presenter;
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
    const tags = rowFlags({
        node,
        known: nodeType !== null,
        expands: nodeType?.expands ?? false,
        issues: Object.hasOwn(build.vm.nodeIssues, node.id) ? build.vm.nodeIssues[node.id] : [],
        queryError,
        hasValidationIssues: presenter.hasFixErrors(node.id),
        incomplete: presenter.isIncomplete(node.id),
        collapsedDescendants,
        collapsedGenerated,
        previewLoaded:
            expanded && listPreviewStates(generated.vm, iso => iso)[node.id]?.status === "loaded",
        isCopy: vm.isCopy,
        dismissible: copyEditor.vm.editable
    });
    const typeLabel = nodeType?.label ?? node.type;
    const selected = vm.selectedId === node.id && !vm.readOnly;
    const titleRef = useRef<HTMLSpanElement>(null);
    // Not `selected`: that is false in a read-only editor, which "Next flagged" still walks.
    const current = vm.selectedId === node.id;
    // Optional call: jsdom has no `scrollIntoView`.
    useEffect(() => {
        if (current) {
            titleRef.current?.scrollIntoView?.({ block: "nearest" });
        }
    }, [current]);
    const addChildReason = selected ? presenter.addChildDisabledReason(node.id) : null;
    const checkable = copyEditor.vm.checkableIds.includes(node.id);
    // A row that cannot be checked keeps the checkbox's place, so the icons line up.
    const showSpacer = !checkable && copyEditor.vm.active && !vm.readOnly;
    const muted = copyEditor.vm.mutedIds.includes(node.id);

    const addChild = (
        <IconButton
            icon={<AddIcon />}
            variant={"ghost"}
            size={"xs"}
            aria-label={ADD_CHILD_LABEL}
            disabled={addChildReason !== null}
            onClick={event => {
                // The row's own click selects and focuses the tree; the action keeps its focus.
                event.stopPropagation();
                presenter.openAddNode(node.id);
            }}
        />
    );

    const dismissTag = (event: React.SyntheticEvent<HTMLSpanElement>): void => {
        // The row's own click selects the node; dismissing keeps it.
        event.stopPropagation();
        copyEditor.markReviewed([node.id]);
    };

    return (
        <>
            {checkable ? (
                // The row's own click selects the node; checking keeps the selection.
                <span onClick={event => event.stopPropagation()}>
                    <Checkbox
                        aria-label={`Select ${node.title || typeLabel}`}
                        checked={copyEditor.vm.selectedIds.includes(node.id)}
                        onChange={() => copyEditor.toggleSelected(node.id)}
                    />
                </span>
            ) : null}
            {showSpacer ? <span aria-hidden={"true"} className={"w-md shrink-0"} /> : null}
            <Tree.Item.Icon
                label={typeLabel}
                element={nodeType ? (nodeType.icon ?? <CategoryIcon />) : <ErrorIcon />}
            />
            <span ref={titleRef}>
                {node.title ? (
                    <Text className={muted ? MUTED : undefined}>{node.title}</Text>
                ) : (
                    <Text className={MUTED}>{typeLabel}</Text>
                )}
            </span>
            {tags.map(tag => (
                <Tag
                    key={tag.text}
                    content={tag.text}
                    variant={tag.variant}
                    onDismiss={tag.dismiss ? dismissTag : undefined}
                    dismissIconLabel={tag.dismiss ? MARK_REVIEWED_TEXT : undefined}
                />
            ))}
            {nodeType === null ? (
                <Text size={"sm"}>{hiddenText(EditorTree.countDescendants(node))}</Text>
            ) : null}
            {selected ? (
                // `ButtonGroup` centres the actions on the row's icon and title.
                <ButtonGroup label={ROW_ACTIONS_LABEL} variant={"ghost"} kind={"icon"} size={"sm"}>
                    {addChildReason ? (
                        <DisabledWithReason reason={addChildReason}>{addChild}</DisabledWithReason>
                    ) : (
                        addChild
                    )}
                    <NodeActionsMenu presenter={presenter} nodeId={node.id} />
                </ButtonGroup>
            ) : null}
        </>
    );
});

/** One tree row: a hand-made node, a list node's preview info row, a preview row or "Show all (n)". */
export const NodeTreeRow = createReactiveComponent(({ presenter, row, node }: NodeTreeRowProps) => {
    if (row.kind === "previewInfo") {
        return (
            <>
                <Text size={"sm"} className={MUTED}>
                    {row.label}
                </Text>
                <Button
                    variant={"ghost"}
                    size={"sm"}
                    text={REFRESH_TEXT}
                    onClick={event => {
                        // The row's own click must not reach the tree.
                        event.stopPropagation();
                        presenter.refreshPreview(row.nodeId);
                    }}
                />
            </>
        );
    }
    if (row.kind === "showAll") {
        return (
            <Link
                to={""}
                onClick={event => {
                    event.preventDefault();
                    event.stopPropagation();
                    presenter.generated.showAll(row.nodeId);
                }}
            >
                {row.label}
            </Link>
        );
    }
    if (row.kind === "generated") {
        return (
            <>
                <Text className={`${MUTED} min-w-0 truncate`}>{row.label}</Text>
                <span className={"shrink-0"}>
                    <Tag content={PREVIEW_TAG.text} variant={PREVIEW_TAG.variant} />
                </span>
                {row.url ? (
                    <Text size={"sm"} className={`${MUTED} min-w-0 truncate`}>
                        {row.url}
                    </Text>
                ) : null}
            </>
        );
    }
    if (!node) {
        return null;
    }
    return <HandMadeRow presenter={presenter} node={node} />;
});
