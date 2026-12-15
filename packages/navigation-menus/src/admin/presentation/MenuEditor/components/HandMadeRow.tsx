import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Checkbox } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { Tree } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { ReactComponent as ErrorIcon } from "@webiny/icons/error_outline.svg";
import type { ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import { listPreviewStates } from "../GeneratedRows/listPreviewStates.js";
import { rowFlags } from "../rowFlags.js";
import { NodeRowActions } from "./NodeRowActions.js";

const MUTED = "text-neutral-strong";
const MARK_REVIEWED_TEXT = "Mark as reviewed";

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

export const HandMadeRow = createReactiveComponent(({ presenter, node }: HandMadeRowProps) => {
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
                <NodeRowActions
                    presenter={presenter}
                    nodeId={node.id}
                    addChildReason={addChildReason}
                />
            ) : null}
        </>
    );
});
