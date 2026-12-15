import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { DropdownMenu } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { MoveDirection } from "../abstractions.js";

export interface NodeActionsMenuProps {
    presenter: MenuEditorPresenter.Interface;
    nodeId: string;
    /** The tree row's (default) or the form header's trigger. */
    placement?: "row" | "header";
}

interface MoveItem {
    direction: MoveDirection;
    text: string;
}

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

// The id is copied from the node actions.
const COPY_ID_TEXT = "Copy node id";
const ID_COPIED_TEXT = "Node id copied";
const MARK_TRANSLATED_TEXT = "Mark as translated";
const MARK_REVIEWED_TEXT = "Mark as reviewed";

const ItemWithReason = ({ reason, children }: ItemWithReasonProps) =>
    reason ? <DisabledWithReason reason={reason}>{children}</DisabledWithReason> : children;

export const NodeActionsMenu = createReactiveComponent(
    ({ presenter, nodeId, placement = "row" }: NodeActionsMenuProps) => {
        const { vm } = presenter;
        const readOnlyReason = vm.readOnlyActionReason;
        const addChildReason = readOnlyReason ?? presenter.addChildDisabledReason(nodeId);
        const moveReason = readOnlyReason ?? vm.moveDisabledReason;
        const toast = useToast();
        const { copyEditor } = presenter;
        const marks = copyEditor.marksFor(nodeId);
        // The form header has its own marks.
        const canMarkTranslated = placement === "row" && marks.canMarkTranslated;
        const canMarkReviewed = placement === "row" && marks.canMarkReviewed;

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
                <ItemWithReason reason={readOnlyReason}>
                    <DropdownMenu.Item
                        text={"Delete"}
                        variant={"destructive"}
                        disabled={readOnlyReason !== null}
                        onClick={() => presenter.deleteNode(nodeId)}
                    />
                </ItemWithReason>
            </DropdownMenu>
        );
    }
);
