import React from "react";
import { observer } from "mobx-react-lite";
import { DropdownMenu, IconButton } from "@webiny/admin-ui";
import { ReactComponent as MoreIcon } from "@webiny/icons/more_horiz.svg";
import { ReactComponent as MoreVerticalIcon } from "@webiny/icons/more_vert.svg";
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

const ItemWithReason = ({ reason, children }: ItemWithReasonProps) =>
    reason ? <DisabledWithReason reason={reason}>{children}</DisabledWithReason> : children;

/** "Node actions" of the selected row (Decision 19); a disabled item explains why. */
export const NodeActionsMenu = observer(
    ({ presenter, nodeId, placement = "row" }: NodeActionsMenuProps) => {
        const { vm } = presenter;
        const addChildReason = presenter.addChildDisabledReason(nodeId);
        const moveReason = vm.moveDisabledReason;

        const move = (direction: MoveDirection): void => {
            presenter.select(nodeId);
            presenter.moveSelected(direction);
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
