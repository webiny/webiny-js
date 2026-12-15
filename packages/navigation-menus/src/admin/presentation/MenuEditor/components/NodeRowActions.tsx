import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { ButtonGroup } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { NodeActionsMenu } from "./NodeActionsMenu.js";

const ROW_ACTIONS_LABEL = "Row actions";
const ADD_CHILD_LABEL = "Add child node";

export interface NodeRowActionsProps {
    presenter: MenuEditorPresenter.Interface;
    nodeId: string;
    addChildReason: string | null;
}

/** The selected hand-made row's actions: add a child and the node's actions menu. */
export const NodeRowActions = createReactiveComponent(
    ({ presenter, nodeId, addChildReason }: NodeRowActionsProps) => {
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
                    presenter.openAddNode(nodeId);
                }}
            />
        );
        return (
            // `ButtonGroup` centres the actions on the row's icon and title.
            <ButtonGroup label={ROW_ACTIONS_LABEL} variant={"ghost"} kind={"icon"} size={"sm"}>
                {addChildReason ? (
                    <DisabledWithReason reason={addChildReason}>{addChild}</DisabledWithReason>
                ) : (
                    addChild
                )}
                <NodeActionsMenu presenter={presenter} nodeId={nodeId} />
            </ButtonGroup>
        );
    }
);
