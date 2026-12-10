import React from "react";
import { observer } from "mobx-react-lite";
import { DropdownMenu, IconButton, useToast } from "@webiny/admin-ui";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
import { findNode } from "~/admin/domain/menuTree/treeQueries.js";
import { DisabledWithReason } from "~/admin/presentation/MenuList/components/DisabledWithReason.js";
import type { IMenuEditorPresenter, MoveDirection } from "../abstractions.js";

export interface NodeActionsMenuProps {
    presenter: IMenuEditorPresenter;
    nodeId: string;
    /** The tree row's (default) or the form header's trigger (`Main` artboard). */
    placement?: "row" | "header";
}

interface MoveItem {
    direction: MoveDirection;
    text: string;
}

// Decision 19 (placeholders).
const MOVE_ITEMS: MoveItem[] = [
    { direction: "up", text: "Move up" },
    { direction: "down", text: "Move down" },
    { direction: "indent", text: "Indent" },
    { direction: "outdent", text: "Outdent" }
];

interface ItemWithReasonProps {
    reason: string | null;
    children: React.ReactElement;
}

// Designer answer: the node form footer is gone; the id is copied from the node actions.
const COPY_ID_TEXT = "Copy node id";
const ID_COPIED_TEXT = "Node id copied";
// Placeholders (7f Decisions 8, 15).
const MARK_TRANSLATED_TEXT = "Mark as translated";
const MARK_REVIEWED_TEXT = "Mark as reviewed";

const ItemWithReason = ({ reason, children }: ItemWithReasonProps) =>
    reason ? <DisabledWithReason reason={reason}>{children}</DisabledWithReason> : children;

/** "Node actions" of the selected row (Decision 19); a disabled item explains why. */
export const NodeActionsMenu = observer(
    ({ presenter, nodeId, placement = "row" }: NodeActionsMenuProps) => {
        const { vm } = presenter;
        const addChildReason = presenter.addChildDisabledReason(nodeId);
        const moveReason = vm.moveDisabledReason;
        const toast = useToast();
        const { copyEditor } = presenter;
        const target = findNode(vm.tree, nodeId);
        // The form header has its own marks.
        const markEnabled = placement === "row" && copyEditor.vm.active && copyEditor.vm.editable;
        const canMarkTranslated = markEnabled && target?.needsTranslation === true;
        const canMarkReviewed =
            markEnabled && (target?.changedBySync === true || target?.movedBySync === true);

        const move = (direction: MoveDirection): void => {
            presenter.select(nodeId);
            presenter.moveSelected(direction);
        };

        const copyId = async (): Promise<void> => {
            await navigator.clipboard.writeText(nodeId);
            toast.showSuccessToast({ title: ID_COPIED_TEXT });
        };

        return (
            <DropdownMenu
                align={"end"}
                trigger={
                    <IconButton
                        icon={placement === "header" ? <MoreVerticalIcon /> : <MoreIcon />}
                        variant={"ghost"}
                        size={placement === "header" ? "sm" : "xs"}
                        aria-label={"Node actions"}
                        // In a tree row the row's own click selects the node; the menu keeps focus.
                        onClick={event => event.stopPropagation()}
                    />
                }
            >
                <ItemWithReason reason={addChildReason}>
                    <DropdownMenu.Item
                        text={"Add child"}
                        disabled={addChildReason !== null}
                        onClick={() => presenter.openAddNode(nodeId)}
                    />
                </ItemWithReason>
                {MOVE_ITEMS.map(item => (
                    <ItemWithReason key={item.direction} reason={moveReason}>
                        <DropdownMenu.Item
                            text={item.text}
                            disabled={moveReason !== null}
                            onClick={() => move(item.direction)}
                        />
                    </ItemWithReason>
                ))}
                {canMarkTranslated ? (
                    <DropdownMenu.Item
                        text={MARK_TRANSLATED_TEXT}
                        onClick={() => copyEditor.markTranslated([nodeId])}
                    />
                ) : null}
                {canMarkReviewed ? (
                    <DropdownMenu.Item
                        text={MARK_REVIEWED_TEXT}
                        onClick={() => copyEditor.markReviewed([nodeId])}
                    />
                ) : null}
                <DropdownMenu.Item text={COPY_ID_TEXT} onClick={() => void copyId()} />
                <DropdownMenu.Separator />
                <DropdownMenu.Item
                    text={"Delete"}
                    variant={"destructive"}
                    onClick={() => presenter.deleteNode(nodeId)}
                />
            </DropdownMenu>
        );
    }
);
