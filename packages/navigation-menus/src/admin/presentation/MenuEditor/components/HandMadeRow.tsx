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
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { NodeRowActions } from "./NodeRowActions.js";
import { MARK_REVIEWED_TEXT } from "./markReviewedText.js";

const MUTED = "text-neutral-strong";

interface HandMadeRowProps {
    presenter: MenuEditorPresenter.Interface;
    node: EditorNode;
}

export const HandMadeRow = createReactiveComponent(({ presenter, node }: HandMadeRowProps) => {
    const { vm, copyEditor, nodeTree } = presenter;
    const nodeType = vm.nodeTypes.find(item => item.type === node.type) ?? null;
    const rowVm = nodeTree.row(node);
    const typeLabel = nodeType?.label ?? node.type;
    const label = presenter.nodeLabel(node);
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
    const muted = !node.title?.trim() || copyEditor.vm.mutedIds.includes(node.id);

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
                        aria-label={`Select ${label}`}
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
            <span ref={titleRef} title={label} className={"min-w-0 truncate"}>
                <Text className={muted ? MUTED : undefined}>{label}</Text>
            </span>
            {rowVm.tags.map(tag => (
                <Tag
                    key={tag.text}
                    className={"shrink-0"}
                    content={tag.text}
                    variant={tag.variant}
                    onDismiss={tag.dismiss ? dismissTag : undefined}
                    dismissIconLabel={tag.dismiss ? MARK_REVIEWED_TEXT : undefined}
                />
            ))}
            {rowVm.hiddenText === null ? null : <Text size={"sm"}>{rowVm.hiddenText}</Text>}
            {selected ? (
                <span className={"flex items-center gap-x-sm shrink-0"}>
                    <NodeRowActions
                        presenter={presenter}
                        nodeId={node.id}
                        addChildReason={addChildReason}
                    />
                </span>
            ) : null}
        </>
    );
});
