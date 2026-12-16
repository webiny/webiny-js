import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import { NodeActionsMenu } from "./NodeActionsMenu.js";
import { NodeFlagHeader } from "./NodeFlagHeader.js";
import type { NodeFormProps } from "./NodeFormProps.js";

const ADD_CHILD_TEXT = "Add child";

export const HeaderActions = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => {
    const showFlagHeader = vm.copy !== null || vm.flaggedText !== "";
    const menu = <NodeActionsMenu presenter={presenter} nodeId={node.id} placement={"header"} />;
    const flagHeader = showFlagHeader ? (
        <NodeFlagHeader
            copy={vm.copy}
            flaggedText={vm.flaggedText}
            nodeId={node.id}
            copyEditor={presenter.copyEditor}
            showMarks={!presenter.vm.readOnly}
        />
    ) : null;
    const actions = (
        <>
            {flagHeader}
            {menu}
        </>
    );
    if (presenter.vm.readOnly || !vm.showAddChild) {
        return actions;
    }
    const addChildReason = presenter.addChildDisabledReason(node.id);
    const addChild = (
        <Button
            variant={"tertiary"}
            size={"sm"}
            icon={<AddIcon />}
            text={ADD_CHILD_TEXT}
            disabled={addChildReason !== null}
            onClick={() => presenter.openAddNode(node.id)}
        />
    );
    return (
        <>
            {addChildReason ? (
                <DisabledWithReason reason={addChildReason}>{addChild}</DisabledWithReason>
            ) : (
                addChild
            )}
            {actions}
        </>
    );
});
